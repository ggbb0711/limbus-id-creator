using System.Text;
using System.Text.Json.Serialization;
using System.Threading.RateLimiting;
using DotNetEnv;
using FluentValidation;
using Google.Apis.Auth;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.EntityFrameworkCore;
using Microsoft.IdentityModel.Tokens;
using Server.Features.Auth.Background;
using Server.Features.Auth.Repository;
using Server.Features.Auth.Service;
using Server.Features.Comment.Repository;
using Server.Features.Comment.Service;
using Server.Features.Images;
using Server.Features.Images.Background;
using Server.Features.Images.Repository;
using Server.Features.Images.Service;
using Server.Features.Post.Repository;
using Server.Features.Post.Service;
using Server.Features.SaveInfo.JsonConverter;
using Server.Features.SaveInfo.Repository;
using Server.Features.SaveInfo.Service;
using Server.Features.User.Repository;
using Server.Features.User.Service;
using Server.Shared.Authorization;
using Server.Shared.CloudStorage;
using Server.Shared.CloudStorage.Service;
using Server.Shared.Database;
using Server.Shared.Middleware;
using Server.Shared.Model;


Env.Load();
var env = Server.Shared.Config.EnvironmentVariables.LoadFromEnvironment();

var builder = WebApplication.CreateBuilder(args);
builder.Services.AddHttpClient();
builder.Services.AddDistributedMemoryCache();

builder.Services.AddDataProtection();

builder.Services.AddCors(options=>
{
    options.AddPolicy("AllowOrigin",
    policy=>
    {
        policy.WithOrigins(env.AllowedOrigins)
            .AllowAnyHeader()
            .AllowAnyMethod()
            .AllowCredentials();
    });
});


builder.Services.AddEndpointsApiExplorer();
builder.Services.AddValidatorsFromAssemblyContaining<Program>();
builder.Services.AddControllers()
    .AddJsonOptions(options=>{
        options.JsonSerializerOptions.Converters.Add(new JsonStringEnumConverter());
        options.JsonSerializerOptions.Converters.Add(new SkillRequestBaseSystemTextJsonConverter());
        options.JsonSerializerOptions.Converters.Add(new TraitTagSystemTextJsonConverter());
    });
builder.Services.AddSwaggerGen();
if(env.Mode.Equals("Published")) builder.Services.AddDbContext<ServerDbContext>(options =>options.UseNpgsql(
    env.RemoteConnection, 
    builder =>
    {
        builder.EnableRetryOnFailure(5, TimeSpan.FromSeconds(10), null);
    }));
else builder.Services.AddDbContext<ServerDbContext>(options => options.UseNpgsql(env.DefaultConnection));
builder.Services.Configure<ApiBehaviorOptions>(options=>
{
    options.InvalidModelStateResponseFactory = context =>
    {
        var kvp = context.ModelState
            .First(kvp => kvp.Value?.Errors.Count>0);
        var message = string.Join(" ", kvp.Value!.Errors.Select(e=>e.ErrorMessage));
        throw new Server.Shared.Exception.ValidationException($"{Server.Shared.Exception.ApiErrors.ValidationFailed.Message}: {message}");
    };
});

builder.Services.AddSingleton(env);
builder.Services.AddScoped<IUserRepository,UserRepository>();
builder.Services.AddScoped<ISessionRepository,SessionRepository>();
builder.Services.AddScoped<IImageObjRepository,ImageObjRepository>();
builder.Services.AddScoped<ISaveInfoRepository<SavedIDInfo,SavedId>,SaveInfoRepository<SavedIDInfo,SavedId>>();
builder.Services.AddScoped<ISaveInfoRepository<SavedEGOInfo,SavedEgo>,SaveInfoRepository<SavedEGOInfo,SavedEgo>>();
builder.Services.AddScoped<ISavedInfoService<SavedIDInfo,SavedId>,SavedInfoService<SavedIDInfo,SavedId>>();
builder.Services.AddScoped<ISavedInfoService<SavedEGOInfo,SavedEgo>,SavedInfoService<SavedEGOInfo,SavedEgo>>();
builder.Services.AddScoped<ISavedSkillRepository,SavedSkillRepository>();
builder.Services.AddScoped<IPostRepository,PostRepository>();
builder.Services.AddScoped<ICommentRepository,CommentRepository>();
builder.Services.AddScoped<IPostViewRepository,PostViewRepository>();
builder.Services.AddScoped<IJwtTokenService, JwtTokenService>();
builder.Services.AddScoped<IUserService,UserService>();
builder.Services.AddScoped<IOAuthService<GoogleJsonWebSignature.Payload>,GoogleOAuthService>();
builder.Services.AddScoped<ISessionService,SessionService>();
builder.Services.AddScoped<ICookieSessionService,CookieSessionService>();
builder.Services.AddSingleton<AWSS3Service>();
builder.Services.AddSingleton<IUploadService>(sp => sp.GetRequiredService<AWSS3Service>());
builder.Services.AddSingleton<IDeleteService>(sp => sp.GetRequiredService<AWSS3Service>());
builder.Services.AddSingleton<IImageStorage>(sp => sp.GetRequiredService<AWSS3Service>());
builder.Services.AddSingleton<IAuthorizationHandler,SameUserAuthorizationHandler>();
builder.Services.AddScoped<IImageObjService,ImageObjService>();
builder.Services.AddScoped<IImageUploadService, ImageUploadService>();
builder.Services.AddScoped<IImageResolveService, ImageResolveService>();
builder.Services.AddScoped<IPostService,PostService>();
builder.Services.AddScoped<IPostCardBuilder,PostCardBuilder>();
builder.Services.AddScoped<ICommentService,CommentService>();
builder.Services.AddScoped<IPostViewService,PostViewService>();
builder.Services.AddHostedService<DeleteExpiredSessionsBackgroundService>();
builder.Services.AddHostedService<UploadImagesBackgroundService>();
builder.Services.AddHostedService<DeleteImagesBackgroundService>();
builder.Services.AddAutoMapper(AppDomain.CurrentDomain.GetAssemblies());
builder.Services.AddValidatorsFromAssemblyContaining<Program>();
builder.Services.AddLogging();
builder.Services.AddAuthentication()
    .AddJwtBearer(config=>
    {
        config.SaveToken = true;
        config.MapInboundClaims = false;
        config.TokenValidationParameters = new TokenValidationParameters()
        {
            ValidateIssuerSigningKey = true,
            IssuerSigningKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(env.JWTSecret)),
            ValidateIssuer = true,
            ValidIssuer = "id-creator-api",
            ValidateAudience = true,
            ValidAudience = "id-creator-client",
            ClockSkew = TimeSpan.FromSeconds(30),
        };
    });
builder.Services.AddRateLimiter(options =>
{
    options.RejectionStatusCode = StatusCodes.Status429TooManyRequests;
    options.AddPolicy(ImageUploadRules.RateLimitPolicy, context => RateLimitPartition.GetFixedWindowLimiter(
        context.User.TryGetUserId(out var userId) ? userId.ToString() : context.Connection.RemoteIpAddress?.ToString() ?? "",
        _ => new FixedWindowRateLimiterOptions { PermitLimit = ImageUploadRules.RequestsPerHour, Window = TimeSpan.FromHours(1) }));
});
builder.Services.AddAuthorizationBuilder()
    .AddPolicy("SameUser", policy =>policy.Requirements.Add(new SameUserRequirement()));

builder.Services.AddExceptionHandler<ApiExceptionHandler>();
builder.Services.AddExceptionHandler<GlobalExceptionHandler>();
builder.Services.AddProblemDetails();

if(!env.ListenOn.IsNullOrEmpty())builder.WebHost.UseUrls(env.ListenOn??"");

var app = builder.Build();
ImageHost.BaseUrl = app.Services.GetRequiredService<IImageStorage>().PublicUrlOf("");

if(env.Mode.Equals("Dev"))
{
    app.UseSwagger();
    app.UseSwaggerUI();
}

app.UseExceptionHandler();

app.UseHttpsRedirection();

app.UseRouting();

app.UseCors("AllowOrigin");

app.UseAuthentication();
app.UseRateLimiter();
app.UseAuthorization();

app.MapControllers();

app.Run();
