using Server.Features.Post;

namespace Server.Tests.Features.Post
{
    public class PostRulesTest
    {
        [Theory]
        [InlineData("LCD Osir Team Ishmael", "lcd-osir-team-ishmael")]
        [InlineData("  W Corp. L3 Cleanup -- Agent!! (Yi Sang) ", "w-corp-l3-cleanup-agent-yi-sang")]
        [InlineData("Héathcliff Señor", "heathcliff-senor")]
        [InlineData("이상 カード", "")]
        [InlineData("", "")]
        public void Slug_MakesLowercaseAsciiWordsJoinedByDashes(string title, string slug)
        {
            Assert.Equal(slug, PostRules.Slug(title));
        }

        [Fact]
        public void Slug_CutsLongTitlesAtAWordBoundary()
        {
            var slug = PostRules.Slug(string.Join(' ', Enumerable.Repeat("seven77", 12)));

            Assert.True(slug.Length <= PostRules.MaxSlugLength);
            Assert.Equal(string.Join('-', Enumerable.Repeat("seven77", 7)), slug);
        }

        [Fact]
        public void Slug_CutsASingleLongWord_AtTheMaxLength()
        {
            Assert.Equal(new string('a', PostRules.MaxSlugLength), PostRules.Slug(new string('a', 80)));
        }

        [Fact]
        public void NewCode_IsTenLowercaseLettersAndDigits()
        {
            Assert.Matches("^[a-z0-9]{10}$", PostRules.NewCode());
        }
    }
}
