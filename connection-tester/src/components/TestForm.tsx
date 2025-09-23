'use client'

import React, { useState } from 'react'

interface TestFormProps {
  onRunTests: (url: string, token: string) => void
  onTestServerAddress: (url: string, token: string, serverAddress: string, port: number, protocol: 'UDP' | 'TCP' | 'TURN/UDP' | 'TURN/TLS') => void
  isRunning: boolean
  onClear: () => void
}

const TestForm: React.FC<TestFormProps> = ({ onRunTests, onTestServerAddress, isRunning, onClear }) => {
  const [url, setUrl] = useState('')
  const [token, setToken] = useState('')
  const [serverAddress, setServerAddress] = useState('')
  const [serverPort, setServerPort] = useState('')
  const [serverProtocol, setServerProtocol] = useState<'UDP' | 'TCP' | 'TURN/UDP' | 'TURN/TLS'>('UDP')
  const [errors, setErrors] = useState<{ url?: string; token?: string; serverAddress?: string; serverPort?: string }>({})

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


  const validateServerAddressForm = () => {
    const newErrors: { url?: string; token?: string; serverAddress?: string; serverPort?: string } = {}
    
    if (!url.trim()) {
      newErrors.url = 'LiveKit URL is required'
    } else if (!url.startsWith('ws://') && !url.startsWith('wss://')) {
      newErrors.url = 'URL must start with ws:// or wss://'
    }
    
    if (!token.trim()) {
      newErrors.token = 'Room token is required'
    }
    
    if (!serverAddress.trim()) {
      newErrors.serverAddress = 'Server address is required'
    }
    
    if (!serverPort.trim()) {
      newErrors.serverPort = 'Server port is required'
    } else {
      const port = parseInt(serverPort.trim())
      if (isNaN(port) || port < 1 || port > 65535) {
        newErrors.serverPort = 'Port must be a number between 1 and 65535'
      }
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


  const handleServerAddressTest = (e: React.FormEvent) => {
    e.preventDefault()
    if (validateServerAddressForm()) {
      const port = parseInt(serverPort.trim())
      onTestServerAddress(url.trim(), token.trim(), serverAddress.trim(), port, serverProtocol)
    }
  }

  const handleClear = () => {
    setUrl('')
    setToken('')
    setServerAddress('')
    setServerPort('')
    setServerProtocol('UDP')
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

      {/* Server Address Testing Section */}
      <div className="mt-8 border-t border-gray-200 pt-6">
        <h3 className="text-lg font-medium text-gray-900 mb-4">Server Address Testing</h3>
        <p className="text-sm text-gray-600 mb-4">
          Test connectivity to a specific server address and port, even if it's not returned by the server. 
          Useful for diagnosing why certain candidates are missing.
        </p>
        
        <form onSubmit={handleServerAddressTest} className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="md:col-span-2">
              <label htmlFor="serverAddress" className="block text-sm font-medium text-gray-700 mb-2">
                Server Address
              </label>
              <input
                type="text"
                id="serverAddress"
                value={serverAddress}
                onChange={(e) => setServerAddress(e.target.value)}
                placeholder="192.168.1.100 or example.com"
                className={`input-field ${errors.serverAddress ? 'border-error-500 focus:ring-error-500' : ''}`}
                disabled={isRunning}
              />
              {errors.serverAddress && (
                <p className="mt-1 text-sm text-error-600">{errors.serverAddress}</p>
              )}
            </div>
            
            <div>
              <label htmlFor="serverPort" className="block text-sm font-medium text-gray-700 mb-2">
                Port
              </label>
              <input
                type="number"
                id="serverPort"
                value={serverPort}
                onChange={(e) => setServerPort(e.target.value)}
                placeholder="7881"
                min="1"
                max="65535"
                className={`input-field ${errors.serverPort ? 'border-error-500 focus:ring-error-500' : ''}`}
                disabled={isRunning}
              />
              {errors.serverPort && (
                <p className="mt-1 text-sm text-error-600">{errors.serverPort}</p>
              )}
            </div>
          </div>

          <div>
            <label htmlFor="serverProtocol" className="block text-sm font-medium text-gray-700 mb-2">
              Protocol
            </label>
            <select
              id="serverProtocol"
              value={serverProtocol}
              onChange={(e) => setServerProtocol(e.target.value as 'UDP' | 'TCP' | 'TURN/UDP' | 'TURN/TLS')}
              className="input-field"
              disabled={isRunning}
            >
              <option value="UDP">UDP</option>
              <option value="TCP">TCP</option>
              <option value="TURN/UDP">TURN/UDP</option>
              <option value="TURN/TLS">TURN/TLS</option>
            </select>
            <p className="mt-1 text-xs text-gray-500">
              Choose the protocol to test for this server address. TURN protocols will use server-provided credentials.
            </p>
          </div>

          <div className="flex space-x-4">
            <button
              type="submit"
              disabled={isRunning}
              className="btn-secondary flex-1 flex items-center justify-center"
            >
              {isRunning ? (
                <>
                  <svg className="animate-spin -ml-1 mr-3 h-5 w-5 text-gray-600" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                  </svg>
                  Testing Server...
                </>
              ) : (
                'Test Server Address'
              )}
            </button>
          </div>
        </form>
      </div>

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
