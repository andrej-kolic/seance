# Loaded by every run with BUILD_PROFILE set, after the stage's file (docs/template/build-profiles.md): the
# placeholder values every check builds with, so a check never calls a real service. Fake values only.
# Every address variable that .env, a stage's file or .env.dev-server sets needs one here; pnpm test fails until it has one.

# A .test host never resolves (RFC 2606). E2E tests answer every request to these in the browser
# (docs/rpc.md#checks-build-with-placeholder-addresses).
APP_REACT_RPC_URL_DEVNET="https://rpc.example.test/devnet"
APP_REACT_RPC_URL_TESTNET="https://rpc.example.test/testnet"
# Mainnet too, so the network dropdown lists it and no check reaches the stage's seance-api.
APP_REACT_RPC_URL_MAINNET="https://rpc.example.test/mainnet"
# Its WebSocket, which no E2E test opens, so no check reaches PublicNode.
APP_REACT_RPC_SUBSCRIPTIONS_URL_MAINNET="wss://rpc.example.test/mainnet"
