#!/bin/bash

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
GREY='\033[1;30m'
NC='\033[0m' # No Color

print_debug() {
    echo -e "${GREY}[DEBUG]${NC} $1"
}

print_info() {
    echo -e "${BLUE}[INFO]${NC} $1"
}

print_success() {
    echo -e "${GREEN}[SUCCESS]${NC} $1"
}

print_warning() {
    echo -e "${YELLOW}[WARNING]${NC} $1"
}

print_error() {
    echo -e "${RED}[ERROR]${NC} $1"
}

# Check if jq and aws are installed
check_dependencies() {
    if ! command -v jq &> /dev/null; then
        print_error "jq is required but not installed. Please install jq first."
        exit 1
    fi

    if ! command -v aws &> /dev/null; then
        print_error "AWS CLI is required but not installed. Please install AWS CLI first."
        exit 1
    fi
}

get_aws_account_id() {
    print_info "Checking AWS credentials..."
    ACCOUNT_ID=$(aws sts get-caller-identity --query Account --output text 2> /dev/null)
    if [ -z "$ACCOUNT_ID" ]; then
        print_error "AWS credentials not configured. Please run 'aws configure' first."
        exit 1
    fi
    print_debug "AWS Account ID: $ACCOUNT_ID"
}
