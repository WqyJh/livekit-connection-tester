'use client'

import React, { useState, useCallback } from 'react'
import { ConnectionCheck, CheckInfo } from '../../../src/connectionHelper/ConnectionCheck'
import { CheckStatus } from '../../../src/connectionHelper/checks/Checker'
import { WebRTCCheck } from '../../../src/connectionHelper/checks/webrtc'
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


  const testServerAddress = useCallback(async (url: string, token: string, serverAddress: string, port: number, protocol: 'UDP' | 'TCP') => {
    setIsRunning(true)
    setResults([])
    setProgress(0)
    setCurrentTest('Testing server address')
    
    try {
      // Create a candidate string from the server address and port
      const candidateString = `candidate:1 1 ${protocol} 2130706431 ${serverAddress} ${port} typ host`
      
      // Parse the constructed candidate string
      const candidate = parseCandidateString(candidateString)
      if (!candidate) {
        throw new Error('Failed to create candidate from server address')
      }

      const checker = new ConnectionCheck(url, token)

      // Listen for check updates
      checker.on('checkUpdate', (id: number, info: CheckInfo) => {
        setResults(prev => {
          const newResults = [...prev]
          const existingIndex = newResults.findIndex(r => r.id === id)
          
          const result: TestResult = {
            id,
            name: `Server Address Test (${serverAddress}:${port}/${protocol})`,
            description: `Testing connectivity to ${serverAddress}:${port} using ${protocol}`,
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

      // Test the constructed candidate using WebRTCCheck directly
      const checkId = Date.now();
      const webrtcCheck = new WebRTCCheck(url, token, {});
      webrtcCheck.setManualCandidate(candidate);
      
      const handleUpdate = (info: any) => {
        setResults(prev => {
          const newResults = [...prev]
          const existingIndex = newResults.findIndex(r => r.id === checkId)
          
          const result: TestResult = {
            id: checkId,
            name: `Server Address Test (${serverAddress}:${port}/${protocol})`,
            description: `Testing connectivity to ${serverAddress}:${port} using ${protocol}`,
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
      setProgress(100)
      setCurrentTest('Server address test completed')
      
    } catch (error) {
      console.error('Server address test failed:', error)
      // Add error result
      setResults(prev => [...prev, {
        id: Date.now(),
        name: 'Server Address Test',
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
