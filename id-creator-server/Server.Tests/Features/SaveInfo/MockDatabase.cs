using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Diagnostics;
using Server.Shared.Database;

namespace Server.Tests.Features.SaveInfo
{
    public class MockDatabase
    {
        public static ServerDbContext CreateDbConnection()
        {
            var options = new DbContextOptionsBuilder<ServerDbContext>()
                .UseInMemoryDatabase(databaseName: Guid.NewGuid().ToString())
                .ConfigureWarnings(warnings => warnings.Ignore(InMemoryEventId.TransactionIgnoredWarning))
                .Options;

            return new ServerDbContext(options);
        }
    }
}