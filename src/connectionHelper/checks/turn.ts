import { SignalClient } from '../../api/SignalClient';
import Room from '../../room/Room';
import { Checker } from './Checker';

interface TURNCandidate {
  url: string;
  username?: string;
  credential?: string;
  protocol: 'udp' | 'tcp';
  isTLS: boolean;
}

export class TURNCheck extends Checker {
  static readonly checkName = 'TURNCheck';

  get description(): string {
    return 'Can connect via TURN';
  }

  private testResults: Array<{
    candidate: TURNCandidate;
    success: boolean;
    duration: number;
    error?: string;
  }> = [];

  async perform(): Promise<void> {
    const signalClient = new SignalClient();
    const joinRes = await signalClient.join(this.url, this.token, {
      autoSubscribe: true,
      maxRetries: 0,
      e2eeEnabled: false,
      websocketTimeout: 15_000,
      singlePeerConnection: false,
    });

    let hasTLS = false;
    let hasTURN = false;
    let hasSTUN = false;
    const turnCandidates: TURNCandidate[] = [];

    // Collect TURN candidates from ICE servers
    for (let iceServer of joinRes.iceServers) {
      for (let url of iceServer.urls) {
        if (url.startsWith('turn:')) {
          hasTURN = true;
          hasSTUN = true;
          turnCandidates.push({
            url,
            username: iceServer.username,
            credential: iceServer.credential,
            protocol: url.includes('tcp') ? 'tcp' : 'udp',
            isTLS: false,
          });
        } else if (url.startsWith('turns:')) {
          hasTURN = true;
          hasSTUN = true;
          hasTLS = true;
          turnCandidates.push({
            url,
            username: iceServer.username,
            credential: iceServer.credential,
            protocol: url.includes('tcp') ? 'tcp' : 'udp',
            isTLS: true,
          });
        }
        if (url.startsWith('stun:')) {
          hasSTUN = true;
        }
      }
    }

    // Add client-side configured TURN servers if any
    if (this.connectOptions?.rtcConfig?.iceServers) {
      for (let iceServer of this.connectOptions.rtcConfig.iceServers) {
        if (typeof iceServer === 'object' && iceServer.urls) {
          const urls = Array.isArray(iceServer.urls) ? iceServer.urls : [iceServer.urls];
          for (let url of urls) {
            if (url.startsWith('turn:') || url.startsWith('turns:')) {
              turnCandidates.push({
                url,
                username: iceServer.username,
                credential: iceServer.credential,
                protocol: url.includes('tcp') ? 'tcp' : 'udp',
                isTLS: url.startsWith('turns:'),
              });
            }
          }
        }
      }
    }

    if (!hasSTUN) {
      this.appendWarning('No STUN servers configured on server side.');
    } else if (hasTURN && !hasTLS) {
      this.appendWarning('TURN is configured server side, but TURN/TLS is unavailable.');
    }
    
    await signalClient.close();

    if (turnCandidates.length === 0) {
      this.appendWarning('No TURN servers configured.');
      this.skip();
      await new Promise((resolve) => setTimeout(resolve, 0));
      return;
    }

    this.appendMessage(`Found ${turnCandidates.length} TURN candidates, testing each one sequentially...`);

    // Reset test results
    this.testResults = [];

    // Test each TURN candidate sequentially
    await this.testTURNCandidatesSequentially(turnCandidates);

    // Generate test summary
    this.appendTestSummary();
  }

  private async testTURNCandidatesSequentially(candidates: TURNCandidate[]): Promise<void> {
    for (let i = 0; i < candidates.length; i++) {
      const candidate = candidates[i];
      await this.testSingleTURNCandidate(candidate, i + 1);
      
      // Add delay between tests to avoid overwhelming the system
      if (i < candidates.length - 1) {
        await new Promise(resolve => setTimeout(resolve, 1000));
      }
    }
  }

  private async testSingleTURNCandidate(candidate: TURNCandidate, index: number): Promise<void> {
    const candidateStr = `${candidate.protocol.toUpperCase()} ${candidate.url} ${candidate.isTLS ? '(TLS)' : ''}`;
    
    this.appendMessage(`Testing TURN candidate ${index}: ${candidateStr}`);

    const startTime = Date.now();
    let success = false;
    let errorMessage = '';
    let testRoom: Room | null = null;

    try {
      // Disconnect current room if connected
      await this.disconnect();
      
      // Create a new room instance for this test
      testRoom = new Room(this.options.roomOptions);
      
      // Configure RTC config to use only this specific TURN server
      const iceServer: RTCIceServer = {
        urls: [candidate.url],
      };
      
      if (candidate.username && candidate.credential) {
        iceServer.username = candidate.username;
        iceServer.credential = candidate.credential;
      }

      const rtcConfig = {
        iceServers: [iceServer],
        iceTransportPolicy: 'relay' as RTCIceTransportPolicy, // Force TURN usage
      };

      const connectOptions = {
        ...this.connectOptions,
        rtcConfig,
      };
      
      // Test connection with this specific TURN server
      await testRoom.connect(this.url, this.token, connectOptions);
      
      const connectionTime = Date.now() - startTime;
      success = true;
      this.appendMessage(`✅ TURN candidate ${index} connected successfully (${connectionTime}ms)`);
      
    } catch (error) {
      errorMessage = error instanceof Error ? error.message : 'Unknown error';
      this.appendWarning(`❌ TURN candidate ${index} failed to connect: ${errorMessage}`);
    } finally {
      // Clean up test room
      if (testRoom) {
        try {
          await testRoom.disconnect();
          await new Promise(resolve => setTimeout(resolve, 500));
        } catch (e) {
          // Ignore cleanup errors
        }
      }
    }

    // Record test result
    this.testResults.push({
      candidate,
      success,
      duration: Date.now() - startTime,
      error: success ? undefined : errorMessage
    });
  }

  private appendTestSummary(): void {
    const successCount = this.testResults.filter(r => r.success).length;
    const total = this.testResults.length;
    const successRate = total > 0 ? Math.round((successCount / total) * 100) : 0;

    // Output summary header
    this.appendMessage(`✅ TURN Test Results Summary (${successCount} passed, ${total - successCount} failed, ${successRate}% success)`);

    // Group by protocol and TLS
    const byType = this.testResults.reduce((acc, result) => {
      const type = `${result.candidate.protocol.toUpperCase()}${result.candidate.isTLS ? '+TLS' : ''}`;
      if (!acc[type]) acc[type] = [];
      acc[type].push(result);
      return acc;
    }, {} as Record<string, typeof this.testResults>);

    // Output results by type
    for (const [type, results] of Object.entries(byType)) {
      const typeSuccess = results.filter(r => r.success).length;
      const typeTotal = results.length;
      const typeSuccessRate = typeTotal > 0 ? Math.round((typeSuccess / typeTotal) * 100) : 0;
      
      // Output type header
      this.appendMessage(`${type} TURN (${typeSuccess}/${typeTotal} passed, ${typeSuccessRate}% success):`);
      
      // Output each result
      for (const result of results) {
        const status = result.success ? '✅' : '❌';
        const url = result.candidate.url;
        const timeInfo = result.success ? `in ${result.duration}ms` : `failed: ${result.error}`;
        this.appendMessage(`${status} ${url} - ${timeInfo}`);
      }
    }

    // If no TURN candidates succeeded, add an error
    if (successCount === 0 && total > 0) {
      this.appendError('All TURN connectivity tests failed. TURN servers may be misconfigured or unreachable.');
    }
  }
}
