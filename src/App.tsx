import { useState, useCallback } from 'react'
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import { Visualizer } from '@/components/visualizer/Visualizer'
import './App.css'
import { ThemeProvider } from "@/components/theme-provider"
import { Mic, Upload, Maximize2, Minimize2 } from "lucide-react"

function App() {
  const [inputSource, setInputSource] = useState<'microphone' | 'file'>('microphone')
  const [audioFile, setAudioFile] = useState<File | undefined>()
  const [isFullscreen, setIsFullscreen] = useState(false)

  const handleFileUpload = useCallback((event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    if (file && file.type.startsWith('audio/')) {
      setAudioFile(file)
      setInputSource('file')
    }
  }, [])

  const handleMicrophoneClick = useCallback(() => {
    setInputSource('microphone')
    setAudioFile(undefined)
  }, [])

  const toggleFullscreen = useCallback(() => {
    setIsFullscreen(prev => !prev)
  }, [])

  if (isFullscreen) {
    return (
      <ThemeProvider defaultTheme="dark" storageKey="vite-ui-theme">
        <div className="fixed inset-0 bg-background">
          <Button
            variant="outline"
            size="icon"
            className="absolute top-4 right-4 z-50"
            onClick={toggleFullscreen}
          >
            <Minimize2 className="h-4 w-4" />
          </Button>
          <Visualizer
            inputSource={inputSource}
            audioFile={audioFile}
            className="w-full h-full"
          />
        </div>
      </ThemeProvider>
    )
  }

  return (
    <ThemeProvider defaultTheme="dark" storageKey="vite-ui-theme">
      <div className="h-screen flex flex-col bg-background text-foreground overflow-hidden">
        {/* Header */}
        <header className="border-b shrink-0">
          <div className="container mx-auto px-4 py-4">
            <h1 className="text-2xl font-bold bg-gradient-to-r from-purple-400 to-pink-600 bg-clip-text text-transparent">
              Vasuala
            </h1>
          </div>
        </header>

        {/* Main Content */}
        <main className="flex-1 container mx-auto px-4 py-8 overflow-hidden">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 h-full">
            {/* Visualization Area */}
            <div className="lg:col-span-9 flex flex-col gap-4">
              <Card className="relative h-[500px] overflow-hidden">
                <Button
                  variant="outline"
                  size="icon"
                  className="absolute top-4 right-4 z-10"
                  onClick={toggleFullscreen}
                >
                  <Maximize2 className="h-4 w-4" />
                </Button>
                <Visualizer
                  inputSource={inputSource}
                  audioFile={audioFile}
                  className="w-full h-full"
                />
              </Card>
            </div>

            {/* Controls */}
            <div className="lg:col-span-3 space-y-4">
              <Card className="p-4">
                <h2 className="text-lg font-semibold mb-4">Input Source</h2>
                <RadioGroup 
                  value={inputSource} 
                  onValueChange={(value: 'microphone' | 'file') => setInputSource(value)}
                  className="grid grid-cols-1 gap-4"
                >
                  <label
                    htmlFor="microphone"
                    className={`flex items-center space-x-2 rounded-lg border p-4 cursor-pointer transition-colors ${
                      inputSource === 'microphone'
                        ? 'bg-primary/10 border-primary'
                        : 'hover:bg-muted/50'
                    }`}
                  >
                    <RadioGroupItem value="microphone" id="microphone" />
                    <div className="flex flex-1 items-center justify-between">
                      <div className="flex items-center space-x-2">
                        <Mic className="w-4 h-4" />
                        <span>Microphone</span>
                      </div>
                      {inputSource === 'microphone' && (
                        <Button
                          onClick={handleMicrophoneClick}
                          size="sm"
                          className="bg-gradient-to-r from-purple-500 to-pink-500 hover:from-purple-600 hover:to-pink-600"
                        >
                          Start
                        </Button>
                      )}
                    </div>
                  </label>

                  <label
                    htmlFor="file"
                    className={`flex items-center space-x-2 rounded-lg border p-4 cursor-pointer transition-colors ${
                      inputSource === 'file'
                        ? 'bg-primary/10 border-primary'
                        : 'hover:bg-muted/50'
                    }`}
                  >
                    <RadioGroupItem value="file" id="file" />
                    <div className="flex flex-1 items-center justify-between">
                      <div className="flex items-center space-x-2">
                        <Upload className="w-4 h-4" />
                        <span>Audio File</span>
                      </div>
                      {inputSource === 'file' && (
                        <div className="flex flex-col items-end gap-2">
                          <input
                            type="file"
                            accept="audio/*"
                            onChange={handleFileUpload}
                            className="hidden"
                            id="audio-upload"
                          />
                          <label htmlFor="audio-upload">
                            <Button
                              size="sm"
                              className="bg-gradient-to-r from-purple-500 to-pink-500 hover:from-purple-600 hover:to-pink-600"
                              asChild
                            >
                              <span>Upload</span>
                            </Button>
                          </label>
                          {audioFile && (
                            <p className="text-xs text-muted-foreground truncate max-w-[140px]">
                              {audioFile.name}
                            </p>
                          )}
                        </div>
                      )}
                    </div>
                  </label>
                </RadioGroup>
              </Card>

              <Card className="p-4">
                <h2 className="text-lg font-semibold mb-4">Visualization Settings</h2>
                <p className="text-sm text-muted-foreground">
                  More visualization controls coming soon...
                </p>
              </Card>
            </div>
          </div>
        </main>
      </div>
    </ThemeProvider>
  )
}

export default App
