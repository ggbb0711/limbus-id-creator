using Google.Apis.Auth;
using Microsoft.IdentityModel.Tokens;
using Server.Features.Images.Enum;
using Server.Features.Images.Service;
using Server.Features.User.DTO;
using Server.Features.User.Repository;
using Server.Shared.Http;
using Server.Shared.Model;

namespace Server.Features.User.Service
{
    public class UserService(IUserRepository userRepository, IImageResolveService imageResolveService) : IUserService
    {
        public async Task<UserModel?> GetUserById(Guid userId)
        {
            return await userRepository.GetByIdAsync(userId);
        }

        public async Task<UserModel?> Login(GoogleJsonWebSignature.Payload googlePayload)
        {
            var user = (await userRepository.FindAsync(new RepositoryGetParams<UserModel>()
            {
                Filter = u => u.UserEmail == googlePayload.Email
            })).FirstOrDefault();

            if(user != null && user.IsBanned()) return null;

            if(user ==null)
            {
                var icon = new ImageObj { Id = Guid.NewGuid(), SourceUrl = googlePayload.Picture ?? "", Status = ImageStatus.Stored };
                var newUser = new UserModel()
                {
                    UserEmail = googlePayload.Email,
                    UserName = googlePayload.Name,
                    UserIconId = icon.Id,
                    UserIcon = icon,
                    CreatedAt = DateTime.Now,
                };

                user = await userRepository.AddAsync(newUser);
                await userRepository.SaveChangeAsync();
            }

            return user;
        }

        public async Task<UserModel?> UpdateUser(Guid userId, UpdateUserProfileDTO updateUserProfileDTO)
        {
            var updatedUser = await userRepository.GetByIdAsync(userId);
            if(updatedUser == null) return null;

            if(!updateUserProfileDTO.UserName.IsNullOrEmpty()) updatedUser.UserName = updateUserProfileDTO.UserName;
            if (updateUserProfileDTO.UserIconId is { } iconId && iconId != updatedUser.UserIconId)
            {
                updatedUser.UserIcon = await imageResolveService.ResolveFile(userId, iconId, ImagePurpose.UserIcon);
                updatedUser.UserIconId = iconId;
            }

            var newUser = await userRepository.UpdateAsync(updatedUser);
            await userRepository.SaveChangeAsync();
            return newUser;
        }

    }
}
