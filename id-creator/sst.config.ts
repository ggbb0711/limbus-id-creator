/// <reference path="./.sst/platform/config.d.ts" />

export default $config({
    app(input) {
        const isProduction = input.stage === 'production'
        return {
            name: 'limbus-id-creator',
            home: 'aws',
            removal: isProduction ? 'retain' : 'remove',
            protect: isProduction,
            providers: { aws: { region: (process.env.AWS_REGION ?? 'us-east-1') as 'us-east-1' } },
        }
    },
    async run() {
        const { readFileSync } = await import('fs')
        const { buildViewerRequestRules } = await import('./infra/edgeRules')
        const { siteEnvironment } = await import('./infra/siteEnvironment')

        const environment = siteEnvironment(process.env)
        const domain = process.env.SITE_DOMAIN

        $transform(sst.aws.Function, args => {
            args.logging = { retention: '2 weeks', format: 'json' }
        })
        $transform(aws.lambda.Function, args => {
            args.loggingConfig = $resolve([args.loggingConfig]).apply(([logging]) =>
                logging?.logFormat === 'JSON'
                    ? { ...logging, applicationLogLevel: 'ERROR', systemLogLevel: 'INFO' }
                    : logging!)
        })

        const site: sst.aws.Nextjs = new sst.aws.Nextjs('Site', {
            environment,
            openNextVersion: '3.9.16',
            domain: domain
                ? { name: domain, redirects: [`www.${domain}`], dns: sst.aws.dns({ override: true }) }
                : undefined,
            server: { memory: '1024 MB' },
            assets: {
                fileOptions: [{ files: 'icons/**', cacheControl: 'public,max-age=31536000,immutable' }],
            },
            edge: {
                viewerRequest: {
                    injection: buildViewerRequestRules({
                        assetUrl: environment.NEXT_PUBLIC_ASSET_URL,
                        notFoundHtml: readFileSync('public/404.html', 'utf8'),
                    }),
                },
            },
            transform: {
                server: args => {
                    args.environment = $resolve([args.environment, site.nodes.cdn!.nodes.distribution.id])
                        .apply(([current, distributionId]) => ({
                            ...(current as Record<string, string>),
                            CLOUDFRONT_DISTRIBUTION_ID: distributionId,
                        }) as Record<string, string>)
                },
            },
        })

        if ($app.stage === 'production') {
            const alertEmail = new sst.Secret('BudgetAlertEmail')
            const alertAt = (notificationType: 'ACTUAL' | 'FORECASTED', threshold: number) => ({
                notificationType,
                threshold,
                thresholdType: 'PERCENTAGE',
                comparisonOperator: 'GREATER_THAN',
                subscriberEmailAddresses: [alertEmail.value],
            })
            new aws.budgets.Budget('MonthlyBudget', {
                budgetType: 'COST',
                timeUnit: 'MONTHLY',
                limitAmount: '10',
                limitUnit: 'USD',
                notifications: [alertAt('ACTUAL', 20), alertAt('ACTUAL', 40), alertAt('ACTUAL', 60), alertAt('FORECASTED', 80)],
            })
        }

        return { url: site.url }
    },
})
