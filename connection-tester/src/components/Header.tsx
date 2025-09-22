import React from 'react'

const Header: React.FC = () => {
  return (
    <header className="text-center">
      <div className="flex items-center justify-center mb-4">
        <div className="w-12 h-12 bg-primary-600 rounded-lg flex items-center justify-center mr-4">
          <svg className="w-8 h-8 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8.111 16.404a5.5 5.5 0 017.778 0M12 20h.01m-7.08-7.071c3.904-3.905 10.236-3.905 14.141 0M1.394 9.393c5.857-5.857 15.355-5.857 21.213 0" />
          </svg>
        </div>
        <h1 className="text-4xl font-bold text-gray-900">
          LiveKit Connection Tester
        </h1>
      </div>
      <p className="text-lg text-gray-600 max-w-2xl mx-auto">
        Test your LiveKit connection quality and diagnose connectivity issues. 
        This tool helps identify network problems that might affect your real-time communication.
      </p>
      <div className="mt-6 p-4 bg-blue-50 border border-blue-200 rounded-lg max-w-2xl mx-auto">
        <p className="text-sm text-blue-800">
          <strong>Tip:</strong> For best results, run tests from the same network environment where your users will connect.
          Create a separate test project to avoid cluttering your production environment.
        </p>
      </div>
    </header>
  )
}

export default Header
