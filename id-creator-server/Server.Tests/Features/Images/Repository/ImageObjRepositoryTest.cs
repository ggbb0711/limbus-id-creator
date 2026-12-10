using AutoFixture;
using Microsoft.EntityFrameworkCore;
using Server.Features.Images.Enum;
using Server.Features.Images.Repository;
using Server.Shared.Database;
using Server.Shared.Model;
using Server.Shared.Model.Interface;
using Server.Tests.Features.SaveInfo;

namespace Server.Tests.Features.Images.Repository
{
    public class ImageObjRepositoryTest
    {
        public enum ReferenceType { IdSave, EgoSave, User, PostCardPreview, PostImage, PostCardImage }

        private static readonly DateTime Now = DateTime.UtcNow;
        private readonly string _databaseName = Guid.NewGuid().ToString();
        private readonly ServerDbContext _db;

        public ImageObjRepositoryTest()
        {
            _db = CreateDb();
        }

        private ServerDbContext CreateDb() => new(new DbContextOptionsBuilder<ServerDbContext>().UseInMemoryDatabase(_databaseName).Options);
        private readonly Fixture _fixture = new();

        private ImageObjRepository Repository => new(_db);

        private ImageObj AddImage(ImageStatus status = ImageStatus.Stored, DateTime? createdAt = null)
        {
            var image = new ImageObj { Id = Guid.NewGuid(), StorageKey = $"img/{Guid.NewGuid()}.webp", Status = status, CreatedAt = createdAt ?? Now };
            _db.ImageObjs.Add(image);
            return image;
        }

        private IEnumerable<ImageObj> Reference(ReferenceType type)
        {
            switch (type)
            {
                case ReferenceType.IdSave:
                    {
                        var save = MockSaveData.CreateSavedIdEntry(_fixture, Guid.NewGuid(), "Effect",
                            offenseSkills: MockSaveData.CreateOffenseSkills(_fixture, 0),
                            defenseSkills: MockSaveData.CreateDefenseSkills(_fixture, 1),
                            customEffects: MockSaveData.CreateCustomEffects(_fixture, 2));
                        _db.SavedIDInfos.Add(save);
                        return save.ImagesOf().Select(slot => slot.Image);
                    }
                case ReferenceType.EgoSave:
                    {
                        var save = MockSaveData.CreateSavedEgoEntry(_fixture, Guid.NewGuid(), "Effect",
                            offenseSkills: MockSaveData.CreateOffenseSkills(_fixture, 0));
                        _db.SavedEGOInfos.Add(save);
                        return save.ImagesOf().Select(slot => slot.Image);
                    }
                case ReferenceType.User:
                    {
                        var icon = AddImage();
                        _db.Users.Add(new Server.Shared.Model.User { Id = Guid.NewGuid(), UserIconId = icon.Id, UserIcon = icon });
                        return [icon];
                    }
                case ReferenceType.PostCardPreview:
                    {
                        var preview = AddImage();
                        _db.PostCard.Add(new PostCard { Id = Guid.NewGuid(), PreviewId = preview.Id, Preview = preview });
                        return [preview];
                    }
                case ReferenceType.PostImage:
                    {
                        var image = AddImage();
                        _db.PostImages.Add(new PostImage { Id = Guid.NewGuid(), PostId = Guid.NewGuid(), ImageObjId = image.Id, Image = image });
                        return [image];
                    }
                default:
                    {
                        var image = AddImage();
                        _db.PostCardImages.Add(new PostCardImage { PostCardId = Guid.NewGuid(), ImageObjId = image.Id, Image = image });
                        return [image];
                    }
            }
        }

        [Theory]
        [InlineData(ReferenceType.IdSave)]
        [InlineData(ReferenceType.EgoSave)]
        [InlineData(ReferenceType.User)]
        [InlineData(ReferenceType.PostCardPreview)]
        [InlineData(ReferenceType.PostImage)]
        [InlineData(ReferenceType.PostCardImage)]
        public async Task FindUnreferenced_SkipsAFileStillReferenced(ReferenceType type)
        {
            var referenced = Reference(type).Select(image => image.Id).ToList();
            var orphan = AddImage();
            await _db.SaveChangesAsync();

            var found = (await Repository.FindUnreferenced(Now, 100)).Select(image => image.Id).ToList();

            Assert.Contains(orphan.Id, found);
            Assert.NotEmpty(referenced);
            Assert.Empty(found.Intersect(referenced));
            Assert.True(await Repository.IsReferenced(referenced[0]));
            Assert.False(await Repository.IsReferenced(orphan.Id));
        }

        [Fact]
        public async Task FindUnreferenced_ReturnsAnIssuedFileOnlyOnceItIsOlderThanTheCutoff()
        {
            var expired = AddImage(ImageStatus.Issued, Now.AddHours(-30));
            var fresh = AddImage(ImageStatus.Issued, Now.AddMinutes(-5));
            await _db.SaveChangesAsync();

            var found = (await Repository.FindUnreferenced(Now.AddHours(-25), 100)).Select(image => image.Id).ToList();

            Assert.Contains(expired.Id, found);
            Assert.DoesNotContain(fresh.Id, found);
        }

        [Fact]
        public async Task SaveOrDetach_StopsTrackingARowWhoseSaveFailed_SoLaterSavesStillWork()
        {
            var gone = AddImage(ImageStatus.Pending);
            var next = AddImage(ImageStatus.Pending);
            await _db.SaveChangesAsync();
            using (var other = CreateDb())
            {
                other.ImageObjs.Remove(await other.ImageObjs.SingleAsync(i => i.Id == gone.Id));
                await other.SaveChangesAsync();
            }

            gone.Status = ImageStatus.Stored;
            await Assert.ThrowsAnyAsync<DbUpdateException>(() => Repository.SaveOrDetach(gone));
            next.Status = ImageStatus.Stored;
            await Repository.SaveOrDetach(next);

            Assert.Equal(EntityState.Detached, _db.Entry(gone).State);
            Assert.Equal(EntityState.Unchanged, _db.Entry(next).State);
        }

        [Fact]
        public async Task FindReusable_ReturnsOnlyTheOwnersFilesWithinTheSizeAndAge()
        {
            var ownerId = Guid.NewGuid();
            const string sha = "abc";
            ImageObj Add(Guid owner, long size, ImageStatus status, DateTime createdAt)
            {
                var image = AddImage(status, createdAt);
                image.OwnerId = owner;
                image.Sha256 = sha;
                image.Size = size;
                return image;
            }
            var stored = Add(ownerId, 100, ImageStatus.Stored, Now.AddDays(-10));
            var freshIssued = Add(ownerId, 100, ImageStatus.Issued, Now.AddMinutes(-5));
            Add(ownerId, 100, ImageStatus.Issued, Now.AddHours(-30));
            Add(ownerId, 5000, ImageStatus.Stored, Now);
            Add(Guid.NewGuid(), 100, ImageStatus.Stored, Now);
            await _db.SaveChangesAsync();

            var found = await Repository.FindReusable(ownerId, sha, 1000, Now.AddHours(-23));

            Assert.Equal([freshIssued.Id, stored.Id], found.Select(image => image.Id));
        }
    }
}
