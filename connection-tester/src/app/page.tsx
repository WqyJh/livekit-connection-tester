'use client'

import { useState } from 'react'
import ConnectionTester from '@/components/ConnectionTester'
import Header from '@/components/Header'
import Footer from '@/components/Footer'

export default function Home() {
  return (
    <main className="container mx-auto px-4 py-8 max-w-4xl">
      <Header />
      <div className="mt-8">
        <ConnectionTester />
      </div>
      <Footer />
    </main>
  )
}
