'use client'

import React, { useState, useRef } from 'react'
import { CheckStatus } from '../../../src/connectionHelper/checks/Checker'
import type { TestResult } from './ConnectionTester'
import { useExportReport } from '../hooks/useExportReport'

interface TestResultsProps {
  results: TestResult[]
}

const TestResults: React.FC<TestResultsProps> = ({ results }) => {
  const [expandedResults, setExpandedResults] = useState<Set<number>>(new Set())
  const [isExportingImage, setIsExportingImage] = useState(false)
  const { exportAsImage } = useExportReport()
  const testResultsRef = useRef<HTMLDivElement>(null)

  const toggleExpanded = (id: number) => {
    setExpandedResults(prev => {
      const newSet = new Set(prev)
      if (newSet.has(id)) {
        newSet.delete(id)
      } else {
        newSet.add(id)
      }
      return newSet
    })
  }

  const getStatusIcon = (status: CheckStatus) => {
    switch (status) {
      case CheckStatus.SUCCESS:
        return (
          <svg className="w-5 h-5 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
          </svg>
        )
      case CheckStatus.FAILED:
        return (
          <svg className="w-5 h-5 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
          </svg>
        )
      case CheckStatus.RUNNING:
        return (
          <svg className="animate-spin w-5 h-5 text-primary-600" fill="none" viewBox="0 0 24 24">
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
          </svg>
        )
      default:
        return (
          <svg className="w-5 h-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
        )
    }
  }

  const getStatusColor = (status: CheckStatus) => {
    switch (status) {
      case CheckStatus.SUCCESS:
        return 'border-green-200 bg-green-50'
      case CheckStatus.FAILED:
        return 'border-red-200 bg-red-50'
      case CheckStatus.RUNNING:
        return 'border-primary-200 bg-primary-50'
      default:
        return 'border-gray-200 bg-gray-50'
    }
  }

  const getOverallStatus = () => {
    const successTests = results.filter(r => r.status === CheckStatus.SUCCESS)
    const failedTests = results.filter(r => r.status === CheckStatus.FAILED)
    const runningTests = results.filter(r => r.status === CheckStatus.RUNNING)

    if (runningTests.length > 0) {
      return { status: 'running', message: 'Tests in progress...' }
    }

    if (failedTests.length === 0 && successTests.length > 0) {
      return { status: 'success', message: 'All tests passed! Your connection looks good.' }
    }

    if (failedTests.length > 0) {
      const criticalFailed = failedTests.some(t => 
        t.name.toLowerCase().includes('websocket') || 
        t.name.toLowerCase().includes('webrtc') ||
        t.name.toLowerCase().includes('turn')
      )
      
      if (criticalFailed) {
        return { 
          status: 'error', 
          message: 'Critical connectivity issues detected. Check your firewall/VPN settings.' 
        }
      } else {
        return { 
          status: 'warning', 
          message: 'Some tests failed, but basic connectivity works.' 
        }
      }
    }

    return { status: 'info', message: 'No test results yet.' }
  }

  const overallStatus = getOverallStatus()

  const exportResults = () => {
    const exportData = {
      timestamp: new Date().toISOString(),
      results: results.map(r => ({
        name: r.name,
        description: r.description,
        status: r.status,
        logs: r.logs,
        data: r.data
      }))
    }
    
    const blob = new Blob([JSON.stringify(exportData, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `livekit-connection-test-${new Date().toISOString().split('T')[0]}.json`
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    URL.revokeObjectURL(url)
  }

  const handleExportImage = async () => {
    setIsExportingImage(true)
    try {
      await exportAsImage(results, testResultsRef)
    } catch (error) {
      console.error('Failed to export image:', error)
      // You could add a toast notification here
    } finally {
      setIsExportingImage(false)
    }
  }

  return (
    <div className="card" ref={testResultsRef} data-testid="test-results">
      <div className="flex items-center justify-between mb-6">
        <h3 className="text-2xl font-semibold text-gray-900">Test Results</h3>
        <div className="flex items-center space-x-4" data-testid="export-buttons">
          <button
            onClick={exportResults}
            className="text-sm text-primary-600 hover:text-primary-700 font-medium flex items-center"
          >
            <svg className="w-4 h-4 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
            </svg>
            Export JSON
          </button>
          <button
            onClick={handleExportImage}
            disabled={isExportingImage}
            className="text-sm text-primary-600 hover:text-primary-700 font-medium flex items-center disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {isExportingImage ? (
              <svg className="animate-spin w-4 h-4 mr-1" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
              </svg>
            ) : (
              <svg className="w-4 h-4 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
              </svg>
            )}
            {isExportingImage ? 'Exporting...' : 'Export Image'}
          </button>
        </div>
      </div>

      {/* Overall Status */}
      <div className={`p-4 rounded-lg border mb-6 ${
        overallStatus.status === 'success' ? 'status-success' :
        overallStatus.status === 'error' ? 'status-error' :
        overallStatus.status === 'warning' ? 'status-warning' :
        'status-info'
      }`}>
        <div className="flex items-center">
          <div className="mr-3">
            {overallStatus.status === 'success' && (
              <svg className="w-6 h-6 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            )}
            {overallStatus.status === 'error' && (
              <svg className="w-6 h-6 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            )}
            {overallStatus.status === 'warning' && (
              <svg className="w-6 h-6 text-yellow-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
              </svg>
            )}
            {overallStatus.status === 'running' && (
              <svg className="animate-spin w-6 h-6 text-primary-600" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
              </svg>
            )}
          </div>
          <div>
            <h4 className="font-semibold">Overall Status</h4>
            <p className="text-sm">{overallStatus.message}</p>
          </div>
        </div>
      </div>

      {/* Individual Test Results */}
      <div className="space-y-4">
        {results.map((result) => (
          <div
            key={result.id}
            className={`border rounded-lg p-4 ${getStatusColor(result.status)}`}
            data-testid="test-result-item"
          >
            <div 
              className="flex items-center justify-between cursor-pointer"
              onClick={() => toggleExpanded(result.id)}
              data-testid="toggle-expanded"
            >
              <div className="flex items-center">
                <div className="mr-3">
                  {getStatusIcon(result.status)}
                </div>
                <div>
                  <h4 className="font-semibold text-gray-900">{result.name}</h4>
                  <p className="text-sm text-gray-600">{result.description}</p>
                </div>
              </div>
              <div className="flex items-center">
                <span className="text-xs font-medium mr-2 px-2 py-1 rounded-full bg-white bg-opacity-50">
                  {CheckStatus[result.status]}
                </span>
                <svg 
                  className={`w-5 h-5 text-gray-400 transform transition-transform ${
                    expandedResults.has(result.id) ? 'rotate-180' : ''
                  }`} 
                  fill="none" 
                  stroke="currentColor" 
                  viewBox="0 0 24 24"
                >
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                </svg>
              </div>
            </div>

            {expandedResults.has(result.id) && (
              <div className="mt-4 pt-4 border-t border-gray-200" data-testid="test-details">
                {result.logs.length > 0 && (
                  <div>
                    <h5 className="font-medium text-gray-900 mb-2">Detailed Logs:</h5>
                    <div className="bg-gray-900 text-gray-100 p-3 rounded text-xs font-mono">
                      {result.logs.map((log, index) => (
                        <div key={index} className={`mb-1 ${
                          log.level === 'error' ? 'text-red-400' :
                          log.level === 'warning' ? 'text-yellow-400' :
                          'text-gray-100'
                        }`}>
                          <span className="text-gray-400">[{log.level.toUpperCase()}]</span> {log.message}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        ))}
      </div>

      {results.length === 0 && (
        <div className="text-center py-8 text-gray-500">
          <svg className="w-12 h-12 mx-auto mb-4 text-gray-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v10a2 2 0 002 2h8a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
          </svg>
          <p>No test results yet. Run a test to see results here.</p>
        </div>
      )}
    </div>
  )
}

export default TestResults
