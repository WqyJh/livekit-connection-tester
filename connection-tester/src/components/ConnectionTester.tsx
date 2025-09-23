'use client'

import React, { useState, useCallback } from 'react'
import { ConnectionCheck, CheckInfo } from '../../../src/connectionHelper/ConnectionCheck'
import { CheckStatus } from '../../../src/connectionHelper/checks/Checker'
import { WebRTCCheck } from '../../../src/connectionHelper/checks/webrtc'
import Room from '../../../src/room/Room'
import { SignalClient } from '../../../src/api/SignalClient'
import TestForm from './TestForm'
import TestResults from './TestResults'
import TestProgress from './TestProgress'

export interface TestResult {
  id: number
  name: string
  description: string
  status: CheckStatus
  logs: Array<{level: 'info' | 'warning' | 'error'; message: string}>
  duration?: number
  data?: any
}

// Helper function to parse candidate string
function parseCandidateString(candidateString: string): RTCIceCandidate | null {
  try {
    // Remove "candidate:" prefix if present
    const cleanCandidate = candidateString.startsWith('candidate:') 
      ? candidateString 
      : `candidate:${candidateString}`
    
    // Create RTCIceCandidate from the string
    const candidate = new RTCIceCandidate({
      candidate: cleanCandidate,
      sdpMLineIndex: 0,
      sdpMid: '0'
    })
    
    return candidate
  } catch (error) {
    console.error('Failed to parse candidate string:', error)
    return null
  }
}

const ConnectionTester: React.FC = () => {
  const [isRunning, setIsRunning] = useState(false)
  const [results, setResults] = useState<TestResult[]>([])
  const [currentTest, setCurrentTest] = useState<string>('')
  const [progress, setProgress] = useState(0)

  const runTests = useCallback(async (url: string, token: string) => {
    setIsRunning(true)
    setResults([])
    setProgress(0)
    
    try {
      const checker = new ConnectionCheck(url, token)
      const testResults: TestResult[] = []
      let completedTests = 0
      const totalTests = 7 // Total number of tests we'll run

      // Listen for check updates
      checker.on('checkUpdate', (id: number, info: CheckInfo) => {
        setResults(prev => {
          const newResults = [...prev]
          const existingIndex = newResults.findIndex(r => r.id === id)
          
          const result: TestResult = {
            id,
            name: info.name,
            description: info.description,
            status: info.status,
            logs: info.logs,
            data: info.data
          }
          
          if (existingIndex >= 0) {
            newResults[existingIndex] = result
          } else {
            newResults.push(result)
          }
          
          return newResults
        })
        
        if (info.status === CheckStatus.SUCCESS || info.status === CheckStatus.FAILED) {
          completedTests++
          setProgress((completedTests / totalTests) * 100)
        }
      })

      // Run essential connectivity tests
      const tests = [
        { name: 'WebSocket Connectivity', fn: () => checker.checkWebsocket() },
        { name: 'WebRTC Connectivity', fn: () => checker.checkWebRTC() },
        { name: 'TURN Server', fn: () => checker.checkTURN() },
        { name: 'Connection Protocol', fn: () => checker.checkConnectionProtocol() },
        { name: 'Reconnection', fn: () => checker.checkReconnect() },
        { name: 'Audio Publishing', fn: () => checker.checkPublishAudio() },
        { name: 'Video Publishing', fn: () => checker.checkPublishVideo() },
      ]

      for (const test of tests) {
        setCurrentTest(test.name)
        try {
          await test.fn()
        } catch (error) {
          console.error(`Test ${test.name} failed:`, error)
        }
      }

      setCurrentTest('Tests completed')
      
    } catch (error) {
      console.error('Connection test failed:', error)
      // Add error result
      setResults(prev => [...prev, {
        id: Date.now(),
        name: 'Connection Error',
        description: 'Failed to initialize connection tests',
        status: CheckStatus.FAILED,
        logs: [{level: 'error' as const, message: error instanceof Error ? error.message : String(error)}]
      }])
    } finally {
      setIsRunning(false)
      setCurrentTest('')
      setProgress(100)
    }
  }, [])

  // Helper function to test TURN server connectivity with server-provided credentials
  const testTURNServerWithServerCredentials = async (
    url: string, 
    token: string, 
    serverAddress: string, 
    port: number, 
    protocol: 'TURN/UDP' | 'TURN/TLS',
    testName: string,
    testDescription: string
  ) => {
    const checkId = Date.now()
    const startTime = Date.now()
    let testRoom: Room | null = null
    
    const updateResult = (status: CheckStatus, logs: Array<{level: 'info' | 'warning' | 'error'; message: string}>) => {
      setResults(prev => {
        const newResults = [...prev]
        const existingIndex = newResults.findIndex(r => r.id === checkId)
        
        const result: TestResult = {
          id: checkId,
          name: testName,
          description: testDescription,
          status,
          logs,
          duration: Date.now() - startTime
        }
        
        if (existingIndex >= 0) {
          newResults[existingIndex] = result
        } else {
          newResults.push(result)
        }
        
        return newResults
      })
    }

    try {
      // First, get ICE servers from the server to obtain credentials
      updateResult(CheckStatus.RUNNING, [
        { level: 'info', message: `Getting TURN credentials from server...` }
      ])

      const signalClient = new SignalClient()
      const joinRes = await signalClient.join(url, token, {
        autoSubscribe: true,
        maxRetries: 0,
        e2eeEnabled: false,
        websocketTimeout: 15_000,
      })

      // Find matching TURN server from server-provided ICE servers
      let matchingTurnServer: RTCIceServer | null = null
      const targetUrl = protocol === 'TURN/TLS' 
        ? `turns:${serverAddress}:${port}`
        : `turn:${serverAddress}:${port}`

      for (const iceServer of joinRes.iceServers) {
        for (const iceUrl of iceServer.urls) {
          // Check if this ICE server matches our target server
          if (iceUrl.includes(serverAddress) && iceUrl.includes(port.toString())) {
            const isTLS = iceUrl.startsWith('turns:')
            const expectedProtocol = protocol === 'TURN/TLS'
            
            if ((isTLS && expectedProtocol) || (!isTLS && !expectedProtocol)) {
              matchingTurnServer = {
                urls: [iceUrl],
                username: iceServer.username,
                credential: iceServer.credential
              }
              break
            }
          }
        }
        if (matchingTurnServer) break
      }

      await signalClient.close()

      if (!matchingTurnServer) {
        throw new Error(`No matching TURN server found for ${serverAddress}:${port} with protocol ${protocol}`)
      }

      // Log the found server and credentials
      updateResult(CheckStatus.RUNNING, [
        { level: 'info', message: `Found matching TURN server: ${matchingTurnServer.urls[0]}` },
        { level: 'info', message: `Using server-provided credentials (username: ${matchingTurnServer.username})` }
      ])

      // Create a new room instance for this test
      testRoom = new Room()
      
      const rtcConfig = {
        iceServers: [matchingTurnServer],
        iceTransportPolicy: 'relay' as RTCIceTransportPolicy, // Force TURN usage
      }

      const connectOptions = {
        rtcConfig,
      }
      
      // Test connection with this specific TURN server
      await testRoom.connect(url, token, connectOptions)
      
      const connectionTime = Date.now() - startTime
      updateResult(CheckStatus.SUCCESS, [
        { level: 'info', message: `Found matching TURN server: ${matchingTurnServer.urls[0]}` },
        { level: 'info', message: `Using server-provided credentials (username: ${matchingTurnServer.username})` },
        { level: 'info', message: `✅ TURN server connected successfully (${connectionTime}ms)` }
      ])
      
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error'
      updateResult(CheckStatus.FAILED, [
        { level: 'info', message: `Testing TURN server: ${protocol === 'TURN/TLS' ? `turns:${serverAddress}:${port}` : `turn:${serverAddress}:${port}`}` },
        { level: 'error', message: `❌ TURN server test failed: ${errorMessage}` }
      ])
    } finally {
      // Clean up test room
      if (testRoom) {
        try {
          await testRoom.disconnect()
          await new Promise(resolve => setTimeout(resolve, 500))
        } catch (e) {
          // Ignore cleanup errors
        }
      }
    }
  }

  const testServerAddress = useCallback(async (url: string, token: string, serverAddress: string, port: number, protocol: 'UDP' | 'TCP' | 'TURN/UDP' | 'TURN/TLS') => {
    setIsRunning(true)
    setResults([])
    setProgress(0)
    setCurrentTest('Testing server address')
    
    try {
      let candidate: RTCIceCandidate | null = null
      let testName = ''
      let testDescription = ''
      
      if (protocol.startsWith('TURN/')) {
        // For TURN protocols, we don't create a candidate string but configure the WebRTC connection directly
        testName = `TURN Server Test (${serverAddress}:${port}/${protocol})`
        testDescription = `Testing TURN connectivity to ${serverAddress}:${port} using ${protocol}`
      } else {
        // For UDP/TCP protocols, create a candidate string
        const candidateString = `candidate:1 1 ${protocol} 2130706431 ${serverAddress} ${port} typ host`
        candidate = parseCandidateString(candidateString)
        if (!candidate) {
          throw new Error('Failed to create candidate from server address')
        }
        testName = `Server Address Test (${serverAddress}:${port}/${protocol})`
        testDescription = `Testing connectivity to ${serverAddress}:${port} using ${protocol}`
      }

      const checker = new ConnectionCheck(url, token)

      // Listen for check updates
      checker.on('checkUpdate', (id: number, info: CheckInfo) => {
        setResults(prev => {
          const newResults = [...prev]
          const existingIndex = newResults.findIndex(r => r.id === id)
          
          const result: TestResult = {
            id,
            name: testName,
            description: testDescription,
            status: info.status,
            logs: info.logs,
            data: info.data
          }
          
          if (existingIndex >= 0) {
            newResults[existingIndex] = result
          } else {
            newResults.push(result)
          }
          
          return newResults
        })
      })

      if (protocol.startsWith('TURN/')) {
        // Test TURN server directly using Room connection with server-provided credentials
        await testTURNServerWithServerCredentials(url, token, serverAddress, port, protocol as 'TURN/UDP' | 'TURN/TLS', testName, testDescription)
      } else {
        // Test the constructed candidate using WebRTCCheck directly
        const checkId = Date.now();
        const webrtcCheck = new WebRTCCheck(url, token, {});
        webrtcCheck.setManualCandidate(candidate!);
        
        const handleUpdate = (info: any) => {
          setResults(prev => {
            const newResults = [...prev]
            const existingIndex = newResults.findIndex(r => r.id === checkId)
            
            const result: TestResult = {
              id: checkId,
              name: testName,
              description: testDescription,
              status: info.status,
              logs: info.logs,
              data: info.data
            }
            
            if (existingIndex >= 0) {
              newResults[existingIndex] = result
            } else {
              newResults.push(result)
            }
            
            return newResults
          })
        };
        
        webrtcCheck.on('update', handleUpdate);
        await webrtcCheck.run();
        webrtcCheck.off('update', handleUpdate);
      }
      setProgress(100)
      setCurrentTest('Server address test completed')
      
    } catch (error) {
      console.error('Server address test failed:', error)
      // Add error result
      setResults(prev => [...prev, {
        id: Date.now(),
        name: protocol.startsWith('TURN/') ? 'TURN Server Test' : 'Server Address Test',
        description: `Failed to test server address ${serverAddress}:${port}`,
        status: CheckStatus.FAILED,
        logs: [{level: 'error' as const, message: error instanceof Error ? error.message : String(error)}]
      }])
    } finally {
      setIsRunning(false)
      setCurrentTest('')
    }
  }, [])

  const clearResults = useCallback(() => {
    setResults([])
    setProgress(0)
    setCurrentTest('')
  }, [])

  return (
    <div className="space-y-8">
      <TestForm 
        onRunTests={runTests}
        onTestServerAddress={testServerAddress}
        isRunning={isRunning}
        onClear={clearResults}
      />
      
      {(isRunning || results.length > 0) && (
        <TestProgress 
          isRunning={isRunning}
          currentTest={currentTest}
          progress={progress}
        />
      )}
      
      {results.length > 0 && (
        <TestResults results={results} />
      )}
    </div>
  )
}

export default ConnectionTester
