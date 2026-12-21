using Server.Features.Images.Service;
using Server.Shared.Background;

namespace Server.Features.Images.Background
{
    public class DeleteImagesBackgroundService(IServiceProvider serviceProvider)
        : PeriodicBackgroundService(serviceProvider, TimeSpan.FromMinutes(5))
    {
        protected override Task DoWork(IServiceProvider services) =>
            services.GetRequiredService<IImageObjService>().DeleteUnreferencedImages();
    }
}
