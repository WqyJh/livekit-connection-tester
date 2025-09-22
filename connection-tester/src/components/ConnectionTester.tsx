'use client'

import React, { useState, useCallback } from 'react'
import { ConnectionCheck, CheckInfo, CheckStatus } from 'livekit-client'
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

  const clearResults = useCallback(() => {
    setResults([])
    setProgress(0)
    setCurrentTest('')
  }, [])

  return (
    <div className="space-y-8">
      <TestForm 
        onRunTests={runTests} 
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
