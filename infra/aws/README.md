# Amazon CloudFront Secure Static Website

Use this solution to create a secure static website for your registered domain name. With this solution, your website:

- Is hosted on [Amazon S3](https://aws.amazon.com/s3/)
- Is distributed by [Amazon CloudFront](https://aws.amazon.com/cloudfront/)
- Uses an SSL/TLS certificate from [AWS Certificate Manager (ACM)](https://aws.amazon.com/certificate-manager/)
- Uses [CloudFront Response Header Policies](https://docs.aws.amazon.com/AmazonCloudFront/latest/DeveloperGuide/adding-response-headers.html) to add security headers to every server response
- Is deployed with [AWS CloudFormation](https://aws.amazon.com/cloudformation/)

## Enhanced Features

This solution is an enhanced version of the [AWS CloudFront Secure Static Site sample](https://github.com/aws-samples/amazon-cloudfront-secure-static-site) with additional features:

### 🚀 **Multi-Environment Support**

- Deploy to multiple environments (development, staging, production) with separate configurations
- Environment-specific domain names and settings
- Isolated infrastructure stacks per environment

### 🔧 **Flexible Deployment Options**

- **GitHub Actions with OIDC**: Separate workflows for infrastructure and content deployments
  - **Infrastructure Workflow**: Manual deployment of CloudFormation stacks only
  - **Content Workflow**: Automated content deployment with build process
- **Local Shell Scripts**: Command-line deployment with helper scripts
- **AWS Console**: Traditional CloudFormation console deployment

### 📦 **Advanced Configuration Management**

- JSON-based configuration system (`deploy-config.json`)
- Environment-specific parameter management
- Separate automated workflows for infrastructure and content deployments

For more information about each of these components, see the **Solution details** section on this page.

## Solution overview

The following diagram shows an overview of how the solution works:

![Architecture](./docs/images/cf-secure-static-site-architecture.png)

1. The viewer requests the website at www.example.com.
2. If the requested object is cached, CloudFront returns the object from its cache to the viewer.
3. If the object is not in CloudFront’s cache, CloudFront requests the object from the origin (an S3 bucket).
4. S3 returns the object to CloudFront
5. CloudFront caches the object.
6. The object is returned to the viewer. Subsequent responses for the object are served from the CloudFront cache.

## Solution details

### S3 configuration

This solution creates an S3 bucket that hosts your static website’s assets. The website is only accessible via CloudFront, not directly from S3.

### CloudFront configuration

This solution creates a CloudFront distribution to serve your website to viewers. The distribution is configured with a CloudFront [origin access control](https://docs.aws.amazon.com/AmazonCloudFront/latest/DeveloperGuide/private-content-restricting-access-to-s3.html) to make sure that the website is only accessible via CloudFront, not directly from S3. The distribution is also configured with a [CloudFront Response Header Policy](https://docs.aws.amazon.com/AmazonCloudFront/latest/DeveloperGuide/adding-response-headers.html) that adds security headers to every response.

### ACM configuration

This solution creates an SSL/TLS certificate in ACM, and attaches it to the CloudFront distribution. This enables the distribution to serve your domain’s website using HTTPS.

### CloudFront Response Header Policy

The CloudFront Response Header Policy adds security headers to every response served by CloudFront.

The security headers can help mitigate some attacks, as explained in the [Amazon CloudFront - Understanding response header policies documentation](https://docs.aws.amazon.com/AmazonCloudFront/latest/DeveloperGuide/understanding-response-headers-policies.html#understanding-response-headers-policies-security). Security headers are a group of headers in the web server response that tell web browsers to take extra security precautions. This solution adds the following headers to each response:

- [Strict-Transport-Security](https://infosec.mozilla.org/guidelines/web_security#http-strict-transport-security)
- [Content-Security-Policy](https://infosec.mozilla.org/guidelines/web_security#content-security-policy)
- [X-Content-Type-Options](https://infosec.mozilla.org/guidelines/web_security#x-content-type-options)
- [X-Frame-Options](https://infosec.mozilla.org/guidelines/web_security#x-frame-options)
- [X-XSS-Protection](https://infosec.mozilla.org/guidelines/web_security#x-xss-protection)
- [Referrer-Policy](https://infosec.mozilla.org/guidelines/web_security#referrer-policy)

For more information, see [Mozilla’s web security guidelines](https://infosec.mozilla.org/guidelines/web_security).

## Prerequisites

You must have a registered domain name, such as example.com, and point it to a Route 53 hosted zone in the same AWS account in which you deploy this solution. For more information, see [Configuring Amazon Route 53 as your DNS service](https://docs.aws.amazon.com/Route53/latest/DeveloperGuide/dns-configuring.html).

You can use `scripts/misc/create-hosted-zone.sh` to create Hosted Zone.

## Deploy the solution

> ⚠️ This template can only be deployed in the `us-east-1` region

To deploy the solution, you can use several methods:

1. **GitHub Actions with OIDC (Recommended)** - Secure automated deployment
2. **AWS CLI** - Command line deployment
3. **AWS CloudFormation Console** - Manual deployment through AWS Console

> **Note:** You must have IAM permissions to launch CloudFormation templates that create IAM roles, and to create all the AWS resources in the solution. Also, you are responsible for the cost of the AWS services used while running this solution. For more information about costs, see the pricing pages for each AWS service.

### Method 1: GitHub Actions with OIDC (Recommended)

This method uses OpenID Connect (OIDC) for secure authentication without storing long-lived AWS credentials in GitHub.

**Prerequisites:**

- Forked repository with GitHub Actions enabled
- AWS CLI configured with admin permissions for initial setup

**Setup Steps:**

1. **Configure the deployment settings** in `deploy-config.json`:

   ```json
   {
     "project_name": "your-project-name",
     "region": "us-east-1",
     "oidc": {
       "oidc_arn": "",
       "github_org": "your-github-username",
       "github_repo": "your-repo-name"
     },
     "environments": {
       "development": {
         "parameters": {
           "DomainName": "example.com",
           "SubDomain": "dev",
           "HostedZoneId": "Z1234567890ABC",
           "CreateApex": "no"
         }
       },
       "staging": {
         "parameters": {
           "DomainName": "example.com",
           "SubDomain": "staging",
           "HostedZoneId": "Z1234567890ABC",
           "CreateApex": "no"
         }
       },
       "production": {
         "parameters": {
           "DomainName": "example.com",
           "SubDomain": "prod",
           "HostedZoneId": "Z1234567890ABC",
           "CreateApex": "yes"
         }
       }
     }
   }
   ```

   If your repo's GitHub sign-in uses ID numbers, also set `github_org_id` and `github_repo_id` under `oidc`, or AWS refuses every deploy with `Not authorized to perform sts:AssumeRoleWithWebIdentity`. To check, run `gh api repos/<org>/<repo>/actions/oidc/customization/sub`: when it shows `"use_immutable_subject":true`, its `sub_claim_prefix` (`repo:<org>@<org id>/<repo>@<repo id>`) holds both numbers. Why: [0028](../../docs/template/decisions/0028-oidc-role-trusts-subject-with-ids.md).

2. **One-time OIDC Setup**:
   - Go to GitHub Actions in your repository
   - Run the "Deploy: AWS: OIDC" workflow
   - Check the confirmation box and run the workflow
   - Copy the outputted Role ARN and add it as repository secret `AWS_ROLE_ARN`
   - Remove any existing AWS access key secrets (no longer needed)

   Alternatively, you can run locally:

   ```bash
   ./scripts/oidc.sh
   ```

3. **Deploy via GitHub Actions**:

   **For Infrastructure Deployment:**
   - Use the "AWS: Deploy: Infrastructure" workflow
   - This is manual-only (workflow_dispatch) and does not require building
   - Select environment (development/staging/production)
   - Only deploys CloudFormation stacks without content

   **For Content Deployment:**
   - Use the "AWS: Deploy: Content" workflow
   - Automatically triggered on branch pushes or manual workflow_dispatch
   - Builds the project and deploys website content
   - Select bundler (web-vite/web-rspack/web-esbuild) and environment when running manually

For detailed OIDC setup instructions, see [docs/OIDC_SETUP.md](docs/OIDC_SETUP.md).

### Method 2: Deploy using local shell scripts

This method uses the included deployment scripts to deploy the solution directly from your local machine.

**Prerequisites:**

- AWS CLI configured with appropriate permissions
- `jq` utility installed for JSON parsing
- `make` utility available

**Setup Steps:**

1. **Clone or download this repository**:

   ```bash
   git clone https://github.com/andrej-kolic/playground-amazon-cloudfront-secure-static-site.git
   cd playground-amazon-cloudfront-secure-static-site
   ```

2. **Configure deployment settings** in `deploy-config.json`:

   ```json
   {
     "project_name": "your-project-name",
     "region": "us-east-1",
     "oidc": {
       "oidc_arn": "",
       "github_org": "your-github-username",
       "github_repo": "your-repo-name"
     },
     "environments": {
       "development": {
         "parameters": {
           "DomainName": "example.com",
           "SubDomain": "dev",
           "HostedZoneId": "Z1234567890ABC",
           "CreateApex": "no"
         }
       },
       "production": {
         "parameters": {
           "DomainName": "example.com",
           "SubDomain": "www",
           "HostedZoneId": "Z1234567890ABC",
           "CreateApex": "yes"
         }
       }
     }
   }
   ```

3. **Deploy the infrastructure**:

   ```bash
   # Deploy to development environment
   ./scripts/deploy.sh infra development

   # Deploy to production environment
   ./scripts/deploy.sh infra production
   ```

4. **Deploy your website content**:
   ```bash
   # First, build the app from the repo root: pnpm build:app (output in apps/$BUNDLER/dist)
   # Then upload it to S3 and invalidate CloudFront cache
   ./scripts/deploy.sh content development
   ```

**Available script commands:**

- `./scripts/deploy.sh help` - Display usage information
- `./scripts/deploy.sh validate` - Validate CloudFormation templates
- `./scripts/deploy.sh infra [env]` - Deploy infrastructure (CloudFormation stacks)
- `./scripts/deploy.sh content [env]` - Deploy website content and invalidate cache
- `./scripts/deploy.sh outputs [env]` - Display stack outputs (URLs, bucket names, etc.)

**Script workflow:**

The `infra` action will:

1. Create an S3 bucket for CloudFormation artifacts
2. Package CloudFormation templates with nested stacks
3. Deploy the complete infrastructure stack

The `content` action will:

1. Upload the build output (`apps/$BUNDLER/dist`) to the S3 bucket: `assets/` (content-hashed files) with a one-year `immutable` cache, everything else with `no-cache`, `index.html` last
2. Delete files no longer in the build
3. Create a CloudFront cache invalidation to refresh content

**Example deployment workflow:**

```bash
# Validate templates first
./scripts/deploy.sh validate

# Deploy infrastructure
./scripts/deploy.sh infra development

# View stack information
./scripts/deploy.sh outputs development

# Update content
# (Rebuild the app first: pnpm build:app from the repo root)
./scripts/deploy.sh content development
```

### Method 3: Use the CloudFormation console

**To deploy the solution using the CloudFormation console**

> **Note**: This enhanced version requires local deployment due to custom templates and configurations. The original AWS sample's one-click deployment is not compatible with the multi-environment and OIDC features. Please use Method 1 or Method 2 above for deployment.

For manual console deployment:

1. Upload the templates from the `templates/` directory to your own S3 bucket
2. Navigate to the [CloudFormation Console](https://console.aws.amazon.com/cloudformation/home?region=us-east-1)
3. Create a new stack using the `templates/main.yaml` template
4. You should see a **Create stack** page, with pre-populated fields that specify the CloudFormation template. Choose the **Next** button at the bottom of the page.
5. On the **Specify stack details** page, enter values for the
   following fields:
   - **SubDomain:** The subdomain for your registered domain name. Viewers use the subdomain to access your website, for example: www.example.com. We recommend using the default value of **www** as the subdomain.
   - **DomainName:** Your registered domain name, such as example.com. This domain must be pointed to a Route 53 hosted zone.
   - **HostedZoneId** The Route 53 Hosted Zone Id containing the domain being used.
   - **CreateApex:** Optionally create an Alias to the domain apex (example.com) in your CloudFront configuration. Default is [no]

   After entering values, choose the **Next** button.

6. On the **Configure stack options** page, you can optionally [add tags and other stack options](https://docs.aws.amazon.com/AWSCloudFormation/latest/UserGuide/cfn-console-add-tags.html). When finished, choose the **Next** button.
7. On the **Review** page, you must scroll down and check the two boxes in the **Capabilities** section:
   - **I acknowledge that AWS CloudFormation might create IAM resources with custom names.**
   - **I acknowledge that AWS CloudFormation might require the following capability: CAPABILITY_AUTO_EXPAND**

   These capabilities allow CloudFormation to create an IAM role that allows access
   to the stack’s resources, and to name the resources dynamically.

8. Choose the **Create stack** button.
9. Wait for the CloudFormation stack to launch. The stack launches some nested stacks, and can take several minutes to finish. When it’s launched, the **Status** changes to **CREATE_COMPLETE**.
10. After the stack is launched, go to **www.example.com** to view your website (replace **example.com** with your domain name). You should see the website’s default content:

![Static website page](./docs/images/static-website.png)

**To replace the website’s default content with your own**

1. Go to the [Amazon S3 console](https://s3.console.aws.amazon.com/s3/home).
2. Choose the bucket whose name is **\<project_name\>-\<environment\>-root**.
   > **Note:** Make sure to choose the bucket with **root** in its name, not **logs**. The bucket with **root** in its name contains the content. The one with **logs** contains only log files.
3. In the bucket, delete the default content, then upload your own.

## Customizing the Solution

### Updating the site Response Headers

To change the Response Header Policy of the site:

1. Make your changes by editing ResponseHeadersPolicy in `templates/cloudfront-site.yaml`. Here you can modify any of the headers for Strict-Transport-Security, Content-Security-Policy, X-Content-Type-Options, X-Frame-Options, X-XSS-Protection, and Referrer-Policy.
2. Deploy the solution using one of described methods

## Resource names

- **Stack:** `{ProjectName}-{Environment}` (e.g. `seance-development`)
- **S3 buckets:** `{ProjectName}-{Environment}-root-{AccountId}-{Region}` for the site, `...-logs-...` for access logs

## Troubleshooting

- **Stack deployment fails:** check the CloudFormation stack events; certificate validation is the usual cause.
- **Content not updating:** check that the S3 upload and the CloudFront invalidation completed.
- **OIDC authentication errors:** check that the GitHub secret `AWS_ROLE_ARN` is set.
- **Domain doesn't resolve:** check the hosted zone configuration and wait for DNS propagation.

## License Summary

This folder is based on the AWS sample above and is licensed under [Apache-2.0](LICENSE); see also [NOTICE](NOTICE).
