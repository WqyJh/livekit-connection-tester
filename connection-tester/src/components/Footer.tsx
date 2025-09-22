import React from 'react'

const Footer: React.FC = () => {
  return (
    <footer className="mt-16 pt-8 border-t border-gray-200">
      <div className="text-center">
        <div className="flex items-center justify-center space-x-6 mb-4">
          <a 
            href="https://docs.livekit.io" 
            target="_blank" 
            rel="noopener noreferrer"
            className="text-primary-600 hover:text-primary-700 font-medium"
          >
            Documentation
          </a>
          <a 
            href="https://github.com/livekit/client-sdk-js" 
            target="_blank" 
            rel="noopener noreferrer"
            className="text-primary-600 hover:text-primary-700 font-medium"
          >
            GitHub
          </a>
          <a 
            href="https://livekit.io" 
            target="_blank" 
            rel="noopener noreferrer"
            className="text-primary-600 hover:text-primary-700 font-medium"
          >
            LiveKit.io
          </a>
        </div>
        <p className="text-gray-500 text-sm">
          Built with LiveKit Client SDK • Open Source
        </p>
        <div className="mt-4 text-xs text-gray-400">
          <p>
            This tool runs connection tests to help diagnose network connectivity issues.
            All tests are performed locally in your browser.
          </p>
        </div>
      </div>
    </footer>
  )
}

export default Footer
