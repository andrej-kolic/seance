# GitHub OIDC Setup for AWS CloudFormation Static Site

This guide explains how to set up OpenID Connect (OIDC) authentication for GitHub Actions to deploy AWS resources without storing long-lived credentials.

## Prerequisites

- AWS CLI configured with admin permissions for initial setup
- GitHub repository with Actions enabled
- Admin access to the AWS account
- For the local script: GitHub CLI (`gh`), signed in with read access to the repository

## Setup Methods

### Method 1: GitHub Actions Workflow (Recommended)

1. **Go to your GitHub repository**
2. **Navigate to Actions tab**
3. **Find the "Deploy: AWS: OIDC" workflow**
4. **Click "Run workflow"**
5. **Check the confirmation box** (acknowledges this is a one-time setup)
6. **Run the workflow**
7. **Copy the Role ARN** from the workflow output
8. **Add it as repository secret** named `AWS_ROLE_ARN`

> **Important**: For the initial OIDC setup, you need AWS access keys with admin permissions configured as repository secrets (`AWS_ACCESS_KEY_ID` and `AWS_SECRET_ACCESS_KEY`). After setup is complete, you can remove these secrets as they're no longer needed.

### Method 2: Local Script

Alternatively, run the setup locally:

```bash
# Deploy OIDC infrastructure using dedicated script
./scripts/oidc.sh
```

This will:

- Create a GitHub OIDC Provider (if one doesn't exist)
- Create an IAM Role with necessary permissions
- Output the Role ARN and setup instructions

## What the Setup Creates

The OIDC setup is a **one-time, account-level operation** that creates:

1. **GitHub OIDC Identity Provider** (if not already present)
   - Allows GitHub Actions to authenticate with AWS
   - Account-wide resource (one per AWS account)

2. **IAM Role for GitHub Actions**
   - Repository-specific role for secure access
   - Configured with necessary CloudFormation permissions
   - Trusted only by jobs in your repository that run in one of the GitHub environments listed under `environments`; rerun the OIDC setup after adding an environment
   - Can change only the stacks and buckets of the environments listed under `environments` (`${ProjectName}-<environment>` and its nested stacks and buckets), the `${ProjectName}-cf-templates-*` bucket, and the Route 53 hosted zones listed as `HostedZoneId`; it gets no IAM permissions; rerun the OIDC setup after adding an environment or a zone

## Configuration

The OIDC setup uses configuration from `deploy-config.json`:

```json
{
  "name": "your-project-name",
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

## Deployment Workflows

After OIDC setup, deploy with these workflows:

- **"Deploy: AWS: Infrastructure"**: deploys the CloudFormation stacks
- **"Deploy: AWS: Content"**: syncs the built site to S3 and invalidates the CloudFront cache

## Security Features

- **Short-lived tokens**: No long-lived AWS credentials stored in GitHub
- **Repository-scoped**: Tokens only work for the specified repository
- **Environment-scoped**: Only jobs that set `environment:` to one of the environments in `deploy-config.json` can assume the role. [T0029-deploy-role-trusts-sub-prefix-per-environment](../../../docs/template/decisions/T0029-deploy-role-trusts-sub-prefix-per-environment.md)
- **Minimal permissions**: IAM role follows principle of least privilege

## Troubleshooting

### OIDC Provider Already Exists

If an OIDC provider already exists, the script automatically detects and uses it. This is normal and expected.

### Permission Issues

Ensure the IAM role has the necessary permissions for:

- CloudFormation operations
- S3 bucket management
- CloudFront operations
- ACM certificate management

An `AccessDenied` on the stack or buckets of an environment you just added means the OIDC setup hasn't run since: the role covers only the environments in `deploy-config.json` when it last ran.

### Token Validation Errors

Check that:

- The repository name matches exactly in the configuration
- The GitHub organization/username is correct
- The workflow has the correct permissions set
- The job sets `environment:` to one of the environments in `deploy-config.json`

## Manual Cleanup

To remove OIDC resources:

```bash
aws cloudformation delete-stack --stack-name your-project-name-github-oidc --region us-east-1
```

## References

- [AWS IAM OIDC Documentation](https://docs.aws.amazon.com/IAM/latest/UserGuide/id_roles_providers_create_oidc.html)
- [GitHub Actions OIDC](https://docs.github.com/en/actions/deployment/security-hardening-your-deployments/about-security-hardening-with-openid-connect)
- [AWS Actions Configure Credentials](https://github.com/aws-actions/configure-aws-credentials)
