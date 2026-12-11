using System.Net;
using System.Text.Json;
using Microsoft.AspNetCore.Http;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using Moq;
using Npgsql;
using Server.Shared.Exception;
using Server.Shared.Http;
using Server.Shared.Middleware;

namespace Server.Tests.Shared.Middleware
{
    public class GlobalExceptionHandlerTest
    {
        private class TestApiException(string message, HttpStatusCode statusCode, string? errorCode = null)
            : ApiException(message, statusCode, errorCode);

        private static DefaultHttpContext CreateHttpContext()
        {
            var context = new DefaultHttpContext();
            context.Response.Body = new MemoryStream();
            return context;
        }

        private static async Task<ApiResponse<object>?> ReadBodyAsync(HttpContext context)
        {
            context.Response.Body.Seek(0, SeekOrigin.Begin);
            return await JsonSerializer.DeserializeAsync<ApiResponse<object>>(
                context.Response.Body,
                new JsonSerializerOptions { PropertyNamingPolicy = JsonNamingPolicy.CamelCase });
        }

        [Fact]
        public async Task ApiExceptionHandler_ReturnsFalse_WhenExceptionIsNotApiException()
        {
            var logger = new Mock<ILogger<ApiExceptionHandler>>();
            var handler = new ApiExceptionHandler(logger.Object);
            var httpContext = CreateHttpContext();
            var exception = new InvalidOperationException("boom");

            var result = await handler.TryHandleAsync(httpContext, exception, CancellationToken.None);

            Assert.False(result);
            Assert.Equal(200, httpContext.Response.StatusCode);
            Assert.Equal(0, httpContext.Response.Body.Length);
        }

        private static DbUpdateException ForeignKeyViolation(string constraintName) =>
            new("save failed", new PostgresException("violation", "ERROR", "ERROR", PostgresErrorCodes.ForeignKeyViolation, constraintName: constraintName));

        [Fact]
        public async Task ApiExceptionHandler_ReturnsConflict_WhenASaveReferencesAnImageTheSweeperJustDeleted()
        {
            var handler = new ApiExceptionHandler(new Mock<ILogger<ApiExceptionHandler>>().Object);
            var httpContext = CreateHttpContext();

            var result = await handler.TryHandleAsync(httpContext, ForeignKeyViolation("FK_SavedIDInfos_ImageObjs_ImageAttachId"), CancellationToken.None);

            Assert.True(result);
            Assert.Equal((int)HttpStatusCode.Conflict, httpContext.Response.StatusCode);
            Assert.Equal(ApiErrors.ImageNotUploaded.Code, (await ReadBodyAsync(httpContext))!.ErrorCode);
        }

        [Fact]
        public async Task ApiExceptionHandler_LeavesOtherForeignKeyViolationsUnhandled()
        {
            var handler = new ApiExceptionHandler(new Mock<ILogger<ApiExceptionHandler>>().Object);

            Assert.False(await handler.TryHandleAsync(CreateHttpContext(), ForeignKeyViolation("FK_Posts_Users_UserId"), CancellationToken.None));
        }

        [Fact]
        public async Task ApiExceptionHandler_HandlesException_WhenExceptionIsApiException()
        {
            var logger = new Mock<ILogger<ApiExceptionHandler>>();
            var handler = new ApiExceptionHandler(logger.Object);
            var httpContext = CreateHttpContext();
            var exception = new TestApiException("invalid request", HttpStatusCode.BadRequest, "BAD_REQUEST");

            var result = await handler.TryHandleAsync(httpContext, exception, CancellationToken.None);

            Assert.True(result);
            Assert.Equal((int)HttpStatusCode.BadRequest, httpContext.Response.StatusCode);
            Assert.Equal("application/json; charset=utf-8", httpContext.Response.ContentType);

            var body = await ReadBodyAsync(httpContext);
            Assert.Equivalent(ApiResponse<object>.Fail("invalid request", "BAD_REQUEST"), body);

            logger.Verify(
                l => l.Log(
                    LogLevel.Warning,
                    It.IsAny<EventId>(),
                    It.Is<It.IsAnyType>((state, t) => state.ToString()!.Contains("invalid request")),
                    exception,
                    It.IsAny<Func<It.IsAnyType, System.Exception?, string>>()),
                Times.Once);
        }

        [Fact]
        public async Task GlobalExceptionHandler_AlwaysReturnsTrue_AndReturnsInternalServerError()
        {
            var logger = new Mock<ILogger<GlobalExceptionHandler>>();
            var handler = new GlobalExceptionHandler(logger.Object);
            var httpContext = CreateHttpContext();
            var exception = new InvalidOperationException("unexpected");

            var result = await handler.TryHandleAsync(httpContext, exception, CancellationToken.None);

            Assert.True(result);
            Assert.Equal((int)HttpStatusCode.InternalServerError, httpContext.Response.StatusCode);
            Assert.Equal("application/json; charset=utf-8", httpContext.Response.ContentType);

            var body = await ReadBodyAsync(httpContext);
            Assert.Equivalent(ApiResponse<object>.Fail(ApiErrors.InternalError.Message, ApiErrors.InternalError.Code), body);

            logger.Verify(
                l => l.Log(
                    LogLevel.Error,
                    It.IsAny<EventId>(),
                    It.Is<It.IsAnyType>((state, t) => state.ToString()!.Contains("Unhandled exception")),
                    exception,
                    It.IsAny<Func<It.IsAnyType, System.Exception?, string>>()),
                Times.Once);
        }
    }
}
