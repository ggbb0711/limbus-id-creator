using Server.Tests.Features.Auth;
using Xunit;

namespace Server.Tests.Shared.Config
{
    public class EnvironmentVariablesTest
    {
        [Theory]
        [InlineData(null)]
        [InlineData("")]
        public void AllowedOrigins_WithoutPreviewUri_OnlyAllowsTheFrontend(string? previewUri)
        {
            var env = EnvironmentVariablesTestHelper.Create(frontendPreviewUri: previewUri);

            Assert.Equal(["https://example.com"], env.AllowedOrigins);
        }

        [Fact]
        public void AllowedOrigins_WithPreviewUri_AllowsBoth()
        {
            var env = EnvironmentVariablesTestHelper.Create(frontendPreviewUri: "https://preview.example.com");

            Assert.Equal(["https://example.com", "https://preview.example.com"], env.AllowedOrigins);
        }
    }
}
