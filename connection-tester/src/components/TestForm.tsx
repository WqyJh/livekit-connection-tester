'use client'

import React, { useState } from 'react'

interface TestFormProps {
  onRunTests: (url: string, token: string) => void
  isRunning: boolean
  onClear: () => void
}

const TestForm: React.FC<TestFormProps> = ({ onRunTests, isRunning, onClear }) => {
  const [url, setUrl] = useState('')
  const [token, setToken] = useState('')
  const [errors, setErrors] = useState<{ url?: string; token?: string }>({})

  const validateForm = () => {
    const newErrors: { url?: string; token?: string } = {}
    
    if (!url.trim()) {
      newErrors.url = 'LiveKit URL is required'
    } else if (!url.startsWith('ws://') && !url.startsWith('wss://')) {
      newErrors.url = 'URL must start with ws:// or wss://'
    }
    
    if (!token.trim()) {
      newErrors.token = 'Room token is required'
    }
    
    setErrors(newErrors)
    return Object.keys(newErrors).length === 0
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (validateForm()) {
      onRunTests(url.trim(), token.trim())
    }
  }

  const handleClear = () => {
    setUrl('')
    setToken('')
    setErrors({})
    onClear()
  }

  const fillExampleData = () => {
    setUrl('wss://your-project.livekit.cloud')
    setToken('your-room-token-here')
    setErrors({})
  }

  return (
    <div className="card">
      <div className="flex items-center justify-between mb-6">
        <h2 className="text-2xl font-semibold text-gray-900">Connection Test</h2>
        <button
          type="button"
          onClick={fillExampleData}
          className="text-sm text-primary-600 hover:text-primary-700 font-medium"
        >
          Fill Example
        </button>
      </div>
      
      <form onSubmit={handleSubmit} className="space-y-6">
        <div>
          <label htmlFor="url" className="block text-sm font-medium text-gray-700 mb-2">
            LiveKit URL
          </label>
          <input
            type="text"
            id="url"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="wss://your-project.livekit.cloud"
            className={`input-field ${errors.url ? 'border-error-500 focus:ring-error-500' : ''}`}
            disabled={isRunning}
          />
          {errors.url && (
            <p className="mt-1 text-sm text-error-600">{errors.url}</p>
          )}
          <p className="mt-1 text-xs text-gray-500">
            Your LiveKit server WebSocket URL (starts with ws:// or wss://)
          </p>
        </div>

        <div>
          <label htmlFor="token" className="block text-sm font-medium text-gray-700 mb-2">
            Room Token
          </label>
          <textarea
            id="token"
            value={token}
            onChange={(e) => setToken(e.target.value)}
            placeholder="eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
            rows={3}
            className={`input-field resize-none ${errors.token ? 'border-error-500 focus:ring-error-500' : ''}`}
            disabled={isRunning}
          />
          {errors.token && (
            <p className="mt-1 text-sm text-error-600">{errors.token}</p>
          )}
          <p className="mt-1 text-xs text-gray-500">
            JWT token for accessing your LiveKit room. Generate this from your server.
          </p>
        </div>

        <div className="flex space-x-4">
          <button
            type="submit"
            disabled={isRunning}
            className="btn-primary flex-1 flex items-center justify-center"
          >
            {isRunning ? (
              <>
                <svg className="animate-spin -ml-1 mr-3 h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                </svg>
                Running Tests...
              </>
            ) : (
              'Start Test'
            )}
          </button>
          
          <button
            type="button"
            onClick={handleClear}
            disabled={isRunning}
            className="btn-secondary"
          >
            Clear
          </button>
        </div>
      </form>

      <div className="mt-6 p-4 bg-yellow-50 border border-yellow-200 rounded-lg">
        <h3 className="text-sm font-medium text-yellow-800 mb-2">Important Notes:</h3>
        <ul className="text-xs text-yellow-700 space-y-1">
          <li>• Use a separate test project to avoid cluttering production data</li>
          <li>• Ensure your token has appropriate permissions for the tests</li>
          <li>• Tests may take 30-60 seconds to complete</li>
          <li>• Some tests require camera/microphone permissions</li>
        </ul>
      </div>
    </div>
  )
}

export default TestForm
