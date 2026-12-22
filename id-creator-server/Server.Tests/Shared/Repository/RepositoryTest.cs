using Server.Shared.Http;
using Server.Shared.Model;
using Server.Shared.Repository;
using Server.Features.SaveInfo.Enum;
using Server.Tests.Features.SaveInfo;

namespace Server.Tests.Shared.Repository
{
    public class RepositoryTest
    {
        private static Save NewSave(string name)
        {
            var id = Guid.NewGuid();
            return new Save
            {
                Id = id,
                UserId = Guid.NewGuid(),
                Type = SaveType.Identity,
                Name = name,
                SaveTime = DateTime.UtcNow,
                Card = new SaveCard { SaveId = id, Title = $"{name} title" },
            };
        }

        [Fact]
        public async Task AddAsync_PersistsEntity_AfterSaveChangeAsync()
        {
            var db = MockDatabase.CreateDbConnection();
            var repo = new Repository<Save>(db);
            var entry = NewSave("Effect");

            var result = await repo.AddAsync(entry);
            await repo.SaveChangeAsync();
            db.ChangeTracker.Clear();

            Assert.Same(entry, result);
            var persisted = await repo.GetByIdAsync(entry.Id);
            Assert.NotNull(persisted);
            Assert.Equal(entry.Name, persisted!.Name);
        }

        [Fact]
        public async Task AddBulkAsync_PersistsAllEntities_AfterSaveChangeAsync()
        {
            var db = MockDatabase.CreateDbConnection();
            var repo = new Repository<Save>(db);
            var entry1 = NewSave("A");
            var entry2 = NewSave("B");

            await repo.AddBulkAsync([entry1, entry2]);
            await repo.SaveChangeAsync();
            db.ChangeTracker.Clear();

            Assert.NotNull(await repo.GetByIdAsync(entry1.Id));
            Assert.NotNull(await repo.GetByIdAsync(entry2.Id));
        }

        [Fact]
        public async Task GetByIdAsync_ReturnsEntity_WhenFound()
        {
            var db = MockDatabase.CreateDbConnection();
            var repo = new Repository<Save>(db);
            var entry = NewSave("Effect");
            db.Saves.Add(entry);
            await db.SaveChangesAsync();
            db.ChangeTracker.Clear();

            var result = await repo.GetByIdAsync(entry.Id);

            Assert.NotNull(result);
            Assert.Equal(entry.Id, result!.Id);
        }

        [Fact]
        public async Task GetByIdAsync_ReturnsNull_WhenNotFound()
        {
            var db = MockDatabase.CreateDbConnection();
            var repo = new Repository<Save>(db);

            var result = await repo.GetByIdAsync(Guid.NewGuid());

            Assert.Null(result);
        }

        [Fact]
        public async Task UpdateAsync_PersistsChanges_AfterSaveChangeAsync()
        {
            var db = MockDatabase.CreateDbConnection();
            var repo = new Repository<Save>(db);
            var entry = NewSave("Effect");
            db.Saves.Add(entry);
            await db.SaveChangesAsync();
            db.ChangeTracker.Clear();

            var detached = await repo.GetByIdAsync(entry.Id);
            Assert.NotNull(detached);
            db.ChangeTracker.Clear();
            detached!.Name = "Updated Name";

            await repo.UpdateAsync(detached);
            await repo.SaveChangeAsync();
            db.ChangeTracker.Clear();

            var persisted = await repo.GetByIdAsync(entry.Id);
            Assert.Equal("Updated Name", persisted!.Name);
        }

        [Fact]
        public async Task UpdateBulkAsync_PersistsChanges_ForAllEntities()
        {
            var db = MockDatabase.CreateDbConnection();
            var repo = new Repository<Save>(db);
            var entry1 = NewSave("A");
            var entry2 = NewSave("B");
            db.Saves.AddRange(entry1, entry2);
            await db.SaveChangesAsync();
            db.ChangeTracker.Clear();

            var detached1 = await repo.GetByIdAsync(entry1.Id);
            var detached2 = await repo.GetByIdAsync(entry2.Id);
            Assert.NotNull(detached1);
            Assert.NotNull(detached2);
            db.ChangeTracker.Clear();
            detached1!.Name = "Updated A";
            detached2!.Name = "Updated B";

            await repo.UpdateBulkAsync([detached1, detached2]);
            await repo.SaveChangeAsync();
            db.ChangeTracker.Clear();

            var persisted1 = await repo.GetByIdAsync(entry1.Id);
            var persisted2 = await repo.GetByIdAsync(entry2.Id);
            Assert.Equal("Updated A", persisted1!.Name);
            Assert.Equal("Updated B", persisted2!.Name);
        }

        [Fact]
        public async Task RemoveAsync_DeletesEntity_AfterSaveChangeAsync()
        {
            var db = MockDatabase.CreateDbConnection();
            var repo = new Repository<Save>(db);
            var entry = NewSave("Effect");
            db.Saves.Add(entry);
            await db.SaveChangesAsync();
            db.ChangeTracker.Clear();

            var tracked = await repo.GetByIdAsync(entry.Id);
            Assert.NotNull(tracked);

            await repo.RemoveAsync(tracked!);
            await repo.SaveChangeAsync();
            db.ChangeTracker.Clear();

            Assert.Null(await repo.GetByIdAsync(entry.Id));
        }

        [Fact]
        public async Task FindAsync_WithNoFilter_AppliesSkipAndTake()
        {
            var db = MockDatabase.CreateDbConnection();
            var repo = new Repository<Save>(db);
            var entry1 = NewSave("A");
            var entry2 = NewSave("B");
            var entry3 = NewSave("C");
            db.Saves.AddRange(entry1, entry2, entry3);
            await db.SaveChangesAsync();
            db.ChangeTracker.Clear();

            var result = await repo.FindAsync(new RepositoryGetParams<Save> { Skip = 0, Take = 1 });

            Assert.Single(result);
        }

        [Fact]
        public async Task FindAsync_WithFilter_AppliesWhereSkipAndTake()
        {
            var db = MockDatabase.CreateDbConnection();
            var repo = new Repository<Save>(db);
            var userId = Guid.NewGuid();
            var matching1 = NewSave("A");
            matching1.UserId = userId;
            var matching2 = NewSave("B");
            matching2.UserId = userId;
            var matching3 = NewSave("C");
            matching3.UserId = userId;
            var nonMatching = NewSave("D");
            db.Saves.AddRange(matching1, matching2, matching3, nonMatching);
            await db.SaveChangesAsync();
            db.ChangeTracker.Clear();

            var result = await repo.FindAsync(new RepositoryGetParams<Save>
            {
                Filter = s => s.UserId == userId,
                Skip = 1,
                Take = 1,
            });

            Assert.Single(result);
        }

        [Fact]
        public async Task FindAsync_AppliesOrderByBeforeSkipAndTake()
        {
            var db = MockDatabase.CreateDbConnection();
            var repo = new Repository<Save>(db);

            var first = NewSave("Effect");
            first.Name = "First";
            first.SaveTime = new DateTime(2020, 1, 1);
            var second = NewSave("Effect");
            second.Name = "Second";
            second.SaveTime = new DateTime(2024, 1, 1);
            var third = NewSave("Effect");
            third.Name = "Third";
            third.SaveTime = new DateTime(2022, 1, 1);
            db.Saves.AddRange(first, second, third);
            await db.SaveChangesAsync();
            db.ChangeTracker.Clear();

            var result = await repo.FindAsync(new RepositoryGetParams<Save>
            {
                Filter = _ => true,
                Skip = 0,
                Take = 2,
                OrderBy = q => q.OrderByDescending(s => s.SaveTime),
            });

            var names = result.Select(s => s.Name).ToList();

            Assert.Equal(2, names.Count);
            Assert.Contains("Second", names);
            Assert.Contains("Third", names);
            Assert.DoesNotContain("First", names);
        }

        [Fact]
        public async Task FindAsync_WithoutIncludeProperties_LeavesCardNavigationNull()
        {
            var db = MockDatabase.CreateDbConnection();
            var repo = new Repository<Save>(db);
            var entry = NewSave("Effect");
            db.Saves.Add(entry);
            await db.SaveChangesAsync();
            db.ChangeTracker.Clear();

            var result = await repo.FindAsync(new RepositoryGetParams<Save> { Filter = s => s.Id == entry.Id });

            var found = Assert.Single(result);
            Assert.Null(found.Card);
        }

        [Fact]
        public async Task FindAsync_WithIncludeProperties_PopulatesCardNavigation()
        {
            var db = MockDatabase.CreateDbConnection();
            var repo = new Repository<Save>(db);
            var entry = NewSave("Effect");
            db.Saves.Add(entry);
            await db.SaveChangesAsync();
            db.ChangeTracker.Clear();

            var result = await repo.FindAsync(new RepositoryGetParams<Save>
            {
                Filter = s => s.Id == entry.Id,
                IncludeProperties = "Card",
            });

            var found = Assert.Single(result);
            Assert.NotNull(found.Card);
            Assert.Equal(entry.Card!.Title, found.Card.Title);
        }

        [Fact]
        public async Task CountAsync_CountsAllEntities_WithoutFilter()
        {
            var db = MockDatabase.CreateDbConnection();
            var repo = new Repository<Save>(db);
            await repo.AddBulkAsync([
                NewSave("A"),
                NewSave("B"),
                NewSave("C"),
            ]);
            await repo.SaveChangeAsync();

            Assert.Equal(3, await repo.CountAsync());
        }

        [Fact]
        public async Task CountAsync_CountsOnlyMatchingEntities_WithFilter()
        {
            var db = MockDatabase.CreateDbConnection();
            var repo = new Repository<Save>(db);
            var userId = Guid.NewGuid();
            var mine1 = NewSave("A");
            var mine2 = NewSave("B");
            var other = NewSave("C");
            mine1.UserId = userId;
            mine2.UserId = userId;
            await repo.AddBulkAsync([mine1, mine2, other]);
            await repo.SaveChangeAsync();

            Assert.Equal(2, await repo.CountAsync(s => s.UserId == userId));
            Assert.Equal(0, await repo.CountAsync(s => s.UserId == Guid.Empty && s.Name == "missing"));
        }
    }
}
