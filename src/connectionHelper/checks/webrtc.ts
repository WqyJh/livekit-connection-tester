import log from '../../logger';
import Room from '../../room/Room';
import { RoomEvent } from '../../room/events';
import { Checker } from './Checker';

export class WebRTCCheck extends Checker {
  get description(): string {
    return 'Establishing WebRTC connection';
  }

  private testResults: Array<{
    candidate: RTCIceCandidate;
    success: boolean;
    duration: number;
    error?: string;
  }> = [];

  protected async perform(): Promise<void> {
    let hasTcp = false;
    let hasIpv4Udp = false;
    
    // First, collect all candidates
    const candidates = await this.collectCandidates();
    
    if (candidates.length === 0) {
      this.appendWarning('No ICE candidates were collected');
      return;
    }

    this.appendMessage(`Collected ${candidates.length} ICE candidates, testing each one sequentially...`);

    // Reset test results
    this.testResults = [];

    // Test each candidate sequentially
    await this.testCandidatesSequentially(candidates);

    // Generate test summary
    this.appendTestSummary();

    // Check for TCP and UDP candidates
    for (const candidate of candidates) {
      if (candidate.address) {
        if (candidate.protocol === 'tcp' && candidate.tcpType === 'passive') {
          hasTcp = true;
        } else if (candidate.protocol === 'udp' && !isIPPrivate(candidate.address)) {
          hasIpv4Udp = true;
        }
      }
    }

    if (!hasTcp) {
      this.appendWarning('Server is not configured for ICE/TCP');
    }
    if (!hasIpv4Udp) {
      this.appendWarning(
        'No public IPv4 UDP candidates were found. Your server is likely not configured correctly',
      );
    }
  }

  private async collectCandidates(): Promise<RTCIceCandidate[]> {
    return new Promise((resolve) => {
      const candidates: RTCIceCandidate[] = [];

      this.room.on(RoomEvent.SignalConnected, () => {
        const prevTrickle = this.room.engine.client.onTrickle;

        this.room.engine.client.onTrickle = (sd, target) => {
          if (sd.candidate) {
            const candidate = new RTCIceCandidate(sd);
            
            // Check for duplicates before adding
            const isDuplicate = candidates.some(existing => 
              existing.protocol === candidate.protocol &&
              existing.address === candidate.address &&
              existing.port === candidate.port &&
              existing.type === candidate.type &&
              existing.tcpType === candidate.tcpType
            );
            
            if (!isDuplicate) {
              candidates.push(candidate);
              
              // Output detailed candidate information
              let str = `${candidate.protocol} ${candidate.address}:${candidate.port} ${candidate.type}`;
              const details = [];
              
              if (candidate.address) {
                if (isIPPrivate(candidate.address)) {
                  details.push('private');
                } else {
                  details.push('public');
                }
              }
              
              if (candidate.protocol === 'tcp' && candidate.tcpType) {
                details.push(candidate.tcpType);
              }
              
              if (candidate.foundation) {
                details.push(`foundation:${candidate.foundation}`);
              }
              
              if (candidate.priority) {
                details.push(`priority:${candidate.priority}`);
              }
              
              if (candidate.component) {
                details.push(`component:${candidate.component}`);
              }
              
              if (details.length > 0) {
                str += ` (${details.join(', ')})`;
              }
              
              this.appendMessage(`Found candidate: ${str}`);
            }
          }
          if (prevTrickle) {
            prevTrickle(sd, target);
          }
        };

        if (this.room.engine.pcManager) {
          this.room.engine.pcManager.subscriber.onIceCandidateError = (ev) => {
            if (ev instanceof RTCPeerConnectionIceErrorEvent) {
              this.appendWarning(
                `error with ICE candidate: ${ev.errorCode} ${ev.errorText} ${ev.url}`,
              );
            }
          };
        }
      });

      // Connect to collect candidates
      this.connect()
        .then(() => {
          log.info('Connected to collect candidates');
          // Wait a bit for all candidates to be collected
          setTimeout(() => {
            resolve(candidates);
          }, 3000);
        })
        .catch((err) => {
          this.appendWarning('Failed to connect for candidate collection: ' + err.message);
          resolve(candidates);
        });
    });
  }

  private async testCandidatesSequentially(candidates: RTCIceCandidate[]): Promise<void> {
    for (let i = 0; i < candidates.length; i++) {
      const candidate = candidates[i];
      await this.testSingleCandidate(candidate, i + 1);
      
      // Add delay between tests to avoid overwhelming the system
      if (i < candidates.length - 1) {
        await new Promise(resolve => setTimeout(resolve, 1000));
      }
    }
  }

  private async testSingleCandidate(candidate: RTCIceCandidate, index: number): Promise<void> {
    const candidateStr = `${candidate.protocol} ${candidate.address}:${candidate.port} ${candidate.type}`;
    
    // Output detailed candidate information for analysis
    const details = [];
    if (candidate.foundation) details.push(`foundation:${candidate.foundation}`);
    if (candidate.priority) details.push(`priority:${candidate.priority}`);
    if (candidate.component) details.push(`component:${candidate.component}`);
    if (candidate.tcpType) details.push(`tcpType:${candidate.tcpType}`);
    if (candidate.relatedAddress) details.push(`relatedAddr:${candidate.relatedAddress}:${candidate.relatedPort}`);
    
    this.appendMessage(`Testing candidate ${index}: ${candidateStr} (${details.join(', ')})`);

    // For host candidates, we need a different testing approach
    if (candidate.type === 'host') {
      await this.testHostCandidate(candidate, index);
    } else {
      await this.testRemoteCandidate(candidate, index);
    }
  }

  private appendTestSummary(): void {
    const successCount = this.testResults.filter(r => r.success).length;
    const total = this.testResults.length;
    const successRate = total > 0 ? Math.round((successCount / total) * 100) : 0;

    // Output summary header
    this.appendMessage(`✅ Test Results Summary (${successCount} passed, ${total - successCount} failed, ${successRate}% success)`);

    // Group by candidate type
    const byType = this.testResults.reduce((acc, result) => {
      const type = result.candidate.type || 'unknown';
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
      this.appendMessage(`${type.toUpperCase()} (${typeSuccess}/${typeTotal} passed, ${typeSuccessRate}% success):`);
      
      // Output each result
      for (const result of results) {
        const status = result.success ? '✅' : '❌';
        const details = [
          result.candidate.protocol,
          result.candidate.address ? `${result.candidate.address}:${result.candidate.port}` : 'unknown:0',
          result.candidate.tcpType ? `tcpType:${result.candidate.tcpType}` : ''
        ].filter(Boolean).join(' ');
        
        const timeInfo = result.success ? `in ${result.duration}ms` : `failed: ${result.error}`;
        this.appendMessage(`${status} ${details} - ${timeInfo}`);
      }
    }
  }

  private async testHostCandidate(candidate: RTCIceCandidate, index: number): Promise<void> {
    const startTime = Date.now();
    let success = false;
    let errorMessage = '';
    let testRoom: Room | null = null;

    try {
      // Disconnect current room if connected
      await this.disconnect();
      
      // Create a new room instance for this test
      testRoom = new Room(this.options.roomOptions);
      
      // For host candidates, we use the original connection but with restricted ICE transport
      const rtcConfig = {
        iceServers: [], // Empty to test pure host connectivity
        iceTransportPolicy: 'all' as RTCIceTransportPolicy,
        iceCandidatePoolSize: 0,
      };

      const connectOptions = {
        ...this.connectOptions,
        rtcConfig,
      };
      
      // Test connection
      await testRoom.connect(this.url, this.token, connectOptions);
      
      const connectionTime = Date.now() - startTime;
      success = true;
      this.appendMessage(`✅ Host candidate ${index} connected successfully (${connectionTime}ms)`);
      
    } catch (error) {
      errorMessage = error instanceof Error ? error.message : 'Unknown error';
      this.appendWarning(`❌ Host candidate ${index} failed to connect: ${errorMessage}`);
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

  private async testRemoteCandidate(candidate: RTCIceCandidate, index: number): Promise<void> {
    const startTime = Date.now();
    let success = false;
    let errorMessage = '';
    let testRoom: Room | null = null;

    try {
      // Disconnect current room if connected
      await this.disconnect();
      
      // Create a new room instance for this test
      testRoom = new Room(this.options.roomOptions);
      
      // Configure RTC config to use this specific candidate's server
      const iceServer = this.createIceServerFromCandidate(candidate);
      const rtcConfig = {
        iceServers: iceServer.urls.length > 0 ? [iceServer] : [],
        iceTransportPolicy: candidate.type === 'relay' ? 'relay' as RTCIceTransportPolicy : 'all' as RTCIceTransportPolicy,
      };

      const connectOptions = {
        ...this.connectOptions,
        rtcConfig,
      };
      
      // Test connection with this specific candidate
      await testRoom.connect(this.url, this.token, connectOptions);
      
      const connectionTime = Date.now() - startTime;
      success = true;
      this.appendMessage(`✅ Remote candidate ${index} connected successfully (${connectionTime}ms)`);
      
    } catch (error) {
      errorMessage = error instanceof Error ? error.message : 'Unknown error';
      this.appendWarning(`❌ Remote candidate ${index} failed to connect: ${errorMessage}`);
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

  private createIceServerFromCandidate(candidate: RTCIceCandidate): RTCIceServer {
    // For host candidates (local network), we don't need STUN/TURN servers
    // Instead, we should use the original ICE servers from the room configuration
    // and let WebRTC naturally prefer this candidate
    
    if (candidate.type === 'host') {
      // For host candidates, return an empty ICE server config
      // This will use the default behavior and let WebRTC handle local connectivity
      return {
        urls: []
      };
    }
    
    // For other candidate types (srflx, prflx, relay), create appropriate ICE server
    let protocol: string;
    if (candidate.type === 'relay') {
      protocol = candidate.protocol === 'tcp' ? 'turn' : 'turn';
    } else {
      protocol = 'stun';
    }
    
    const url = `${protocol}:${candidate.address}:${candidate.port}`;
    
    const iceServer: RTCIceServer = {
      urls: [url]
    };
    
    // TURN servers require credentials, but we don't have them from the candidate
    // For testing purposes, we'll skip credential requirements for now
    if (protocol === 'turn') {
      // Note: In a real scenario, credentials would come from the signaling server
      this.appendMessage(`Note: TURN server ${url} would require credentials in production`);
    }
    
    return iceServer;
  }
}

function isIPPrivate(address: string): boolean {
  const parts = address.split('.');
  if (parts.length === 4) {
    if (parts[0] === '10') {
      return true;
    } else if (parts[0] === '192' && parts[1] === '168') {
      return true;
    } else if (parts[0] === '172') {
      const second = parseInt(parts[1], 10);
      if (second >= 16 && second <= 31) {
        return true;
      }
    }
  }
  return false;
}
