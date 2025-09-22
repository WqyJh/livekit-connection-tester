import { useCallback } from 'react'
import html2canvas from 'html2canvas'
import { TestResult } from '../components/ConnectionTester'
import { CheckStatus } from 'livekit-client'

export const useExportReport = () => {
  const exportAsImage = useCallback(async (results: TestResult[], elementRef?: React.RefObject<HTMLDivElement>) => {
    try {
      let targetElement: HTMLElement
      
      if (elementRef?.current) {
        // Use the actual DOM element from the page
        targetElement = elementRef.current
      } else {
        // Fallback: try to find the test results container
        const testResultsElement = document.querySelector('[data-testid="test-results"]') as HTMLElement
        if (testResultsElement) {
          targetElement = testResultsElement
        } else {
          throw new Error('Could not find test results element to export')
        }
      }

      // Since React conditionally renders collapsed content, we need to temporarily expand all results
      // We'll do this by triggering the toggle function for each collapsed item
      const collapseButtons = targetElement.querySelectorAll('[data-testid="toggle-expanded"]')
      const itemsToCollapse: HTMLElement[] = []
      
      collapseButtons.forEach((button) => {
        const resultContainer = button.closest('[data-testid="test-result-item"]')
        if (resultContainer) {
          const detailsElement = resultContainer.querySelector('[data-testid="test-details"]')
          if (!detailsElement) {
            // This item is collapsed, we need to expand it
            ;(button as HTMLElement).click()
            itemsToCollapse.push(button as HTMLElement)
          }
        }
      })

      // Wait a moment for React to re-render the expanded content
      await new Promise(resolve => setTimeout(resolve, 100))

      // Create a clone for export to avoid affecting the original
      const clonedElement = targetElement.cloneNode(true) as HTMLElement
      clonedElement.style.position = 'absolute'
      clonedElement.style.left = '-9999px'
      clonedElement.style.top = '0'
      clonedElement.style.width = '800px'
      clonedElement.style.backgroundColor = '#ffffff'
      clonedElement.style.padding = '32px'
      clonedElement.style.boxShadow = 'none'
      
      // Hide the export buttons in the cloned element
      const exportButtonsContainer = clonedElement.querySelector('[data-testid="export-buttons"]')
      if (exportButtonsContainer) {
        ;(exportButtonsContainer as HTMLElement).style.display = 'none'
      }
      
      // Add timestamp header to the clone
      const header = document.createElement('div')
      header.style.textAlign = 'center'
      header.style.marginBottom = '24px'
      header.style.paddingBottom = '16px'
      header.style.borderBottom = '2px solid #e5e7eb'
      header.innerHTML = `
        <h1 style="font-size: 24px; font-weight: bold; color: #111827; margin: 0 0 8px 0;">
          LiveKit Connection Test Report
        </h1>
        <p style="color: #6b7280; margin: 0; font-size: 14px;">
          Generated on ${new Date().toLocaleString()}
        </p>
      `
      clonedElement.insertBefore(header, clonedElement.firstChild)
      
      // Add to DOM temporarily
      document.body.appendChild(clonedElement)
      
      // Generate canvas
      const canvas = await html2canvas(clonedElement, {
        useCORS: true,
        allowTaint: true
      })
      
      // Remove cloned element
      document.body.removeChild(clonedElement)
      
      // Restore original collapsed state by clicking the items we expanded
      itemsToCollapse.forEach((button: HTMLElement) => {
        button.click()
      })
      
      // Convert to blob and download
      canvas.toBlob((blob) => {
        if (blob) {
          const url = URL.createObjectURL(blob)
          const a = document.createElement('a')
          a.href = url
          a.download = `livekit-connection-test-report-${new Date().toISOString().split('T')[0]}.png`
          document.body.appendChild(a)
          a.click()
          document.body.removeChild(a)
          URL.revokeObjectURL(url)
        }
      }, 'image/png')
      
    } catch (error) {
      console.error('Failed to export report as image:', error)
      throw error
    }
  }, [])

  return { exportAsImage }
}
