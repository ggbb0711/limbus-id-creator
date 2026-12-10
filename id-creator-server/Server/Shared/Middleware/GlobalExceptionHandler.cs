using System.Net;
using Microsoft.AspNetCore.Diagnostics;
using Microsoft.EntityFrameworkCore;
using Npgsql;
using Server.Shared.Exception;
using Server.Shared.Http;

namespace Server.Shared.Middleware
{
    public class ApiExceptionHandler(ILogger<ApiExceptionHandler> logger) : IExceptionHandler
    {
        public async ValueTask<bool> TryHandleAsync(HttpContext httpContext, System.Exception exception, CancellationToken cancellationToken)
        {
            var apiException = exception as ApiException ?? SweptImageConflict(exception);
            if (apiException == null) return false;

            logger.LogWarning(exception, "Handled API exception: {Message}", exception.Message);

            httpContext.Response.ContentType = "application/json";
            httpContext.Response.StatusCode = (int)apiException.StatusCode;
            await httpContext.Response.WriteAsJsonAsync(
                ApiResponse<object>.Fail(apiException.Message, apiException.ErrorCode), cancellationToken);

            return true;
        }

        private static ApiException? SweptImageConflict(System.Exception exception) =>
            exception is DbUpdateException { InnerException: PostgresException { SqlState: PostgresErrorCodes.ForeignKeyViolation } postgres }
                && postgres.ConstraintName?.Contains("_ImageObjs_") == true
                ? new ConflictException(ApiErrors.ImageNotUploaded)
                : null;
    }

    public class GlobalExceptionHandler(ILogger<GlobalExceptionHandler> logger) : IExceptionHandler
    {
        public async ValueTask<bool> TryHandleAsync(HttpContext httpContext, System.Exception exception, CancellationToken cancellationToken)
        {
            logger.LogError(exception, "Unhandled exception");

            httpContext.Response.ContentType = "application/json";
            httpContext.Response.StatusCode = (int)HttpStatusCode.InternalServerError;
            await httpContext.Response.WriteAsJsonAsync(
                ApiResponse<object>.Fail(ApiErrors.InternalError.Message, ApiErrors.InternalError.Code), cancellationToken);

            return true;
        }
    }
}
