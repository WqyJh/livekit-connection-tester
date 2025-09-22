# LiveKit Connection Tester

A modern web application for testing LiveKit connectivity and diagnosing network issues. Built with Next.js and the LiveKit Client SDK.

## Features

- **Comprehensive Testing**: Tests WebSocket, WebRTC, TURN, and media publishing capabilities
- **Real-time Progress**: Live updates during test execution with detailed progress tracking
- **Detailed Results**: Expandable test results with logs and error information
- **Export Functionality**: Export test results as JSON for further analysis
- **Modern UI**: Clean, responsive interface built with Tailwind CSS
- **Best Practices**: Follows open-source project standards with proper documentation

## Getting Started

### Prerequisites

- Node.js 18+ 
- npm, yarn, or pnpm
- A LiveKit server instance
- Valid LiveKit room token

### Installation

1. Navigate to the connection-tester directory:
```bash
cd connection-tester
```

2. Install dependencies:
```bash
npm install
# or
yarn install
# or
pnpm install
```

3. Run the development server:
```bash
npm run dev
# or
yarn dev
# or
pnpm dev
```

4. Open [http://localhost:3000](http://localhost:3000) in your browser.

## Usage

1. **Enter LiveKit URL**: Your LiveKit server WebSocket URL (e.g., `wss://your-project.livekit.cloud`)
2. **Enter Room Token**: A valid JWT token for accessing your LiveKit room
3. **Click "Start Test"**: The application will run a series of connectivity tests
4. **Review Results**: Check the detailed results and logs for any issues

### Test Types

The application runs the following tests:

- **WebSocket Connectivity**: Verifies WebSocket connection to LiveKit servers
- **WebRTC Connectivity**: Tests WebRTC peer connection establishment
- **TURN Server**: Validates TURN server connectivity for NAT traversal
- **Connection Protocol**: Compares TCP vs UDP connectivity
- **Reconnection**: Tests connection recovery after interruption
- **Audio Publishing**: Verifies microphone access and audio publishing
- **Video Publishing**: Tests camera access and video publishing

## Interpreting Results

### Status Indicators

- ✅ **Success**: Test passed successfully
- ❌ **Failed**: Test failed - check logs for details
- 🔄 **Running**: Test currently in progress
- ⏳ **Pending**: Test waiting to run

### Common Issues

- **All tests fail**: Likely firewall or VPN blocking connections
- **TURN test fails**: NAT traversal issues, check TURN server configuration
- **Media tests fail**: Camera/microphone permissions or hardware issues

## Best Practices

1. **Use Test Project**: Create a separate LiveKit project for testing to avoid cluttering production data
2. **Network Environment**: Run tests from the same network where your users will connect
3. **Token Permissions**: Ensure your test token has appropriate permissions for all test types
4. **Export Results**: Save test results for troubleshooting and support requests

## Development

### Project Structure

```
connection-tester/
├── src/
│   ├── app/                 # Next.js app directory
│   │   ├── globals.css     # Global styles
│   │   ├── layout.tsx      # Root layout
│   │   └── page.tsx        # Main page
│   └── components/         # React components
│       ├── ConnectionTester.tsx  # Main test orchestrator
│       ├── TestForm.tsx         # Input form
│       ├── TestProgress.tsx     # Progress indicator
│       ├── TestResults.tsx      # Results display
│       ├── Header.tsx           # Page header
│       └── Footer.tsx           # Page footer
├── package.json
├── next.config.js
├── tailwind.config.js
└── README.md
```

### Building for Production

```bash
npm run build
npm start
```

## Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Add tests if applicable
5. Submit a pull request

## License

This project is part of the LiveKit Client SDK and follows the same Apache 2.0 license.

## Support

- [LiveKit Documentation](https://docs.livekit.io)
- [GitHub Issues](https://github.com/livekit/client-sdk-js/issues)
- [LiveKit Community](https://livekit.io/community)

## Related Projects

- [LiveKit Client SDK](https://github.com/livekit/client-sdk-js)
- [LiveKit Server](https://github.com/livekit/livekit)
- [LiveKit Examples](https://github.com/livekit/client-example-nextjs)
