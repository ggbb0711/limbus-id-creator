using Server.Features.Images.Enum;
using Server.Features.Images.Service;
using Server.Shared.Background;
using Server.Shared.CloudStorage.Service;

namespace Server.Features.Images.Background
{
    public class UploadImagesBackgroundService(IServiceProvider serviceProvider)
        : PeriodicBackgroundService(serviceProvider, TimeSpan.FromSeconds(15))
    {
        protected override async Task DoWork(IServiceProvider services)
        {
            var uploadService = services.GetRequiredService<IUploadService>();
            var imageObjService = services.GetRequiredService<IImageObjService>();
            var images = await imageObjService.GetImagesByStatus(ImageStatus.Pending, 500);

            foreach (var image in images)
            {
                try
                {
                    var source = image.SourceUrl ?? "";
                    if (!FileHelper.IsBase64Png(source))
                    {
                        await imageObjService.MarkStored(image);
                        continue;
                    }
                    var storageKey = image.Id.ToString();
                    await uploadService.Upload(Convert.FromBase64String(source.Replace(FileHelper.Base64PngPrefix, "")), storageKey);
                    await imageObjService.MarkUploaded(image, storageKey);
                }
                catch (System.Exception ex)
                {
                    Console.WriteLine(ex.Message);
                }
            }
        }
    }
}
