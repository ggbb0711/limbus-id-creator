namespace Server.Shared.Background
{
    public abstract class PeriodicBackgroundService(IServiceProvider serviceProvider, TimeSpan period) : BackgroundService
    {
        protected abstract Task DoWork(IServiceProvider services);

        protected async override Task ExecuteAsync(CancellationToken stoppingToken)
        {
            using PeriodicTimer timer = new(period);

            while (!stoppingToken.IsCancellationRequested && await timer.WaitForNextTickAsync(stoppingToken))
            {
                try
                {
                    using var scope = serviceProvider.CreateScope();
                    await DoWork(scope.ServiceProvider);
                }
                catch (System.Exception ex)
                {
                    Console.WriteLine(ex.Message);
                }
            }
        }
    }
}
