import type { ChatMessage, ChatRoom, MessageRole } from '@/types/electron'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { MessageSquare, Plus, Settings, Trash2 } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'

import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'

export default function ChatPage() {
  const [chatRooms, setChatRooms] = useState<ChatRoom[]>([])
  const [selectedRoom, setSelectedRoom] = useState<ChatRoom | null>(null)
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [inputMessage, setInputMessage] = useState('')
  const [isStreaming, setIsStreaming] = useState(false)
  const [streamingContent, setStreamingContent] = useState('')
  const [apiKeyDialogOpen, setApiKeyDialogOpen] = useState(false)
  const [apiKey, setApiKey] = useState('')
  const messagesEndRef = useRef<HTMLDivElement>(null)
  const streamingMessageRef = useRef<ChatMessage | null>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    loadChatRooms()
    setupStreamListeners()
    return () => {
      cleanupStreamListeners()
    }
  }, [])

  useEffect(() => {
    if (selectedRoom) {
      loadMessages(selectedRoom.id)
    } else {
      setMessages([])
    }
  }, [selectedRoom])

  useEffect(() => {
    scrollToBottom()
  }, [messages, streamingContent])

  useEffect(() => {
    // Focus input when component mounts or selectedRoom changes
    if (selectedRoom && inputRef.current) {
      inputRef.current.focus()
    }
  }, [selectedRoom])

  useEffect(() => {
    // Focus input after sending a message
    if (!isStreaming && inputRef.current) {
      inputRef.current.focus()
    }
  }, [isStreaming])

  useEffect(() => {
    // Refocus input when dialogs close
    if (!apiKeyDialogOpen && inputRef.current && selectedRoom) {
      inputRef.current.focus()
    }
  }, [apiKeyDialogOpen, selectedRoom])

  const setupStreamListeners = () => {
    window.electronAPI.chat.onStreamChunk((chunk: string) => {
      setStreamingContent((prev) => prev + chunk)
    })

    window.electronAPI.chat.onStreamComplete(async () => {
      // Stop streaming indicator but keep content visible until messages reload
      setIsStreaming(false)
      // Reload messages - loadMessages will clear streamingContent if message is saved
      if (selectedRoom) {
        await loadMessages(selectedRoom.id)
      }
      // Clear streaming ref
      streamingMessageRef.current = null
    })

    window.electronAPI.chat.onStreamError((error: string) => {
      console.error('Stream error:', error)
      setIsStreaming(false)
      setStreamingContent('')
      streamingMessageRef.current = null
      // Reload messages to ensure consistency
      if (selectedRoom) {
        loadMessages(selectedRoom.id)
      }
      alert(`Error: ${error}`)
    })
  }

  const cleanupStreamListeners = () => {
    window.electronAPI.chat.removeAllListeners('chat:streamChunk')
    window.electronAPI.chat.removeAllListeners('chat:streamComplete')
    window.electronAPI.chat.removeAllListeners('chat:streamError')
  }

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'instant' })
  }

  const loadChatRooms = async () => {
    try {
      const data = await window.electronAPI.chatRooms.getAll()
      setChatRooms(data)
      if (data.length > 0 && !selectedRoom) {
        setSelectedRoom(data[0])
      }
    } catch (error) {
      console.error('Error loading chat rooms:', error)
    }
  }

  const loadMessages = async (chatRoomId: string) => {
    try {
      const data = await window.electronAPI.chatMessages.getByChatRoomId(chatRoomId)
      setMessages(data)
      // After loading messages, clear streaming content if we have an assistant message saved
      if (streamingContent && data.length > 0) {
        const lastMessage = data[data.length - 1]
        // If the last message is an assistant message, streaming completed and was saved
        if (lastMessage.role === 'assistant') {
          // Clear streaming content immediately - the DB message will be displayed instead
          setStreamingContent('')
        }
      }
    } catch (error) {
      console.error('Error loading messages:', error)
    }
  }

  const handleCreateRoom = async () => {
    try {
      const room = await window.electronAPI.chatRooms.create({ title: 'New Chat' })
      setChatRooms((prev) => [room, ...prev])
      setSelectedRoom(room)
    } catch (error) {
      console.error('Error creating chat room:', error)
    }
  }

  const handleDeleteRoom = async (id: string) => {
    if (confirm('Are you sure you want to delete this chat room?')) {
      try {
        await window.electronAPI.chatRooms.delete(id)
        setChatRooms((prev) => prev.filter((r) => r.id !== id))
        if (selectedRoom?.id === id) {
          const remaining = chatRooms.filter((r) => r.id !== id)
          setSelectedRoom(remaining.length > 0 ? remaining[0] : null)
        }
      } catch (error) {
        console.error('Error deleting chat room:', error)
      }
    }
  }

  const handleSendMessage = async () => {
    if (!inputMessage.trim() || !selectedRoom || isStreaming) return

    const userMessage = inputMessage.trim()
    setInputMessage('')
    setIsStreaming(true)
    setStreamingContent('')

    // Optimistically add user message to UI
    const tempUserMessage: ChatMessage = {
      id: Date.now(), // Temporary ID
      chatRoomId: selectedRoom.id,
      role: 'user' as MessageRole,
      content: userMessage,
      createdAt: new Date().toISOString(),
    }
    setMessages((prev) => [...prev, tempUserMessage])

    // Create a temporary assistant message for streaming
    streamingMessageRef.current = {
      id: Date.now() + 1, // Temporary ID
      chatRoomId: selectedRoom.id,
      role: 'assistant' as MessageRole,
      content: '',
      createdAt: new Date().toISOString(),
    }

    try {
      window.electronAPI.chat.streamMessage(selectedRoom.id, userMessage)
    } catch (error) {
      console.error('Error sending message:', error)
      setIsStreaming(false)
      setStreamingContent('')
      streamingMessageRef.current = null
      // Reload messages to get the actual saved user message
      loadMessages(selectedRoom.id)
    }
  }

  const handleSetApiKey = async () => {
    if (!apiKey.trim()) return

    try {
      await window.electronAPI.anthropic.setApiKey(apiKey)
      setApiKeyDialogOpen(false)
      setApiKey('')
    } catch (error) {
      console.error('Error setting API key:', error)
    }
  }

  return (
    <div className="flex h-screen bg-background">
      {/* Sidebar */}
      <div className="flex flex-col w-64 border-r bg-muted/40">
        <div className="p-4 border-b">
          <div className="flex justify-between items-center mb-4">
            <h2 className="text-lg font-semibold">Chat Rooms</h2>
            <div className="flex gap-2">
              <Button
                variant="ghost"
                size="icon"
                onClick={() => setApiKeyDialogOpen(true)}
                title="Settings"
              >
                <Settings className="w-4 h-4" />
              </Button>
              <Button
                variant="ghost"
                size="icon"
                onClick={handleCreateRoom}
                title="New Chat"
              >
                <Plus className="w-4 h-4" />
              </Button>
            </div>
          </div>
        </div>

        <div className="overflow-y-auto flex-1">
          {chatRooms.length === 0 ? (
            <div className="p-4 text-sm text-center text-muted-foreground">
              No chat rooms yet. Create one to get started!
            </div>
          ) : (
            <div className="p-2">
              {chatRooms.map((room) => (
                <div
                  key={room.id}
                  className={`group flex items-center justify-between p-3 rounded-lg cursor-pointer mb-1 ${
                    selectedRoom?.id === room.id
                      ? 'bg-primary text-primary-foreground'
                      : 'hover:bg-muted'
                  }`}
                  onClick={() => setSelectedRoom(room)}
                >
                  <div className="flex flex-1 gap-2 items-center min-w-0">
                    <MessageSquare className="flex-shrink-0 w-4 h-4" />
                    <span className="text-sm truncate">{room.title}</span>
                  </div>
                  <Button
                    variant="ghost"
                    size="icon"
                    className={`h-6 w-6 opacity-0 group-hover:opacity-100 ${
                      selectedRoom?.id === room.id ? 'hover:bg-primary-foreground/20' : ''
                    }`}
                    onClick={(e) => {
                      e.stopPropagation()
                      handleDeleteRoom(room.id)
                    }}
                  >
                    <Trash2 className="w-3 h-3" />
                  </Button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Main Chat Area */}
      <div className="flex flex-col flex-1">
        {selectedRoom ? (
          <>
            {/* Messages Area */}
            <div className="overflow-y-auto flex-1 p-6">
              <div className="mx-auto space-y-6 max-w-3xl">
                {messages.map((message) => (
                  <div
                    key={message.id}
                    className={`flex gap-4 ${
                      message.role === 'user' ? 'justify-end' : 'justify-start'
                    }`}
                  >
                    <div
                      className={`max-w-[80%] rounded-lg p-4 ${
                        message.role === 'user'
                          ? 'bg-primary text-primary-foreground'
                          : 'bg-muted'
                      }`}
                    >
                      <div className="whitespace-pre-wrap">{message.content}</div>
                    </div>
                  </div>
                ))}
                {streamingContent && (
                  <div className="flex gap-4 justify-start">
                    <div className="max-w-[80%] rounded-lg p-4 bg-muted">
                      <div className="whitespace-pre-wrap">
                        {streamingContent}
                        {isStreaming && <span className="animate-pulse">▊</span>}
                      </div>
                    </div>
                  </div>
                )}
                <div ref={messagesEndRef} />
              </div>
            </div>

            {/* Input Area */}
            <div className="p-4 border-t">
              <div className="mx-auto max-w-3xl">
                <div className="flex gap-2">
                  <Input
                    ref={inputRef}
                    value={inputMessage}
                    onChange={(e) => setInputMessage(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && !e.shiftKey) {
                        e.preventDefault()
                        handleSendMessage()
                      }
                    }}
                    onBlur={() => {
                      // Refocus immediately when input loses focus
                      if (selectedRoom && !isStreaming && inputRef.current) {
                        setTimeout(() => {
                          inputRef.current?.focus()
                        }, 0)
                      }
                    }}
                    placeholder="Type your message..."
                    disabled={isStreaming}
                    className="flex-1"
                  />
                  <Button onClick={handleSendMessage} disabled={isStreaming || !inputMessage.trim()}>
                    Send
                  </Button>
                </div>
              </div>
            </div>
          </>
        ) : (
          <div className="flex flex-1 justify-center items-center">
            <div className="text-center">
              <MessageSquare className="mx-auto mb-4 w-12 h-12 text-muted-foreground" />
              <h3 className="mb-2 text-lg font-semibold">No chat room selected</h3>
              <p className="mb-4 text-muted-foreground">Create a new chat room to get started</p>
              <Button onClick={handleCreateRoom}>
                <Plus className="mr-2 w-4 h-4" />
                New Chat Room
              </Button>
            </div>
          </div>
        )}
      </div>

      {/* API Key Dialog */}
      <Dialog open={apiKeyDialogOpen} onOpenChange={setApiKeyDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Set Anthropic API Key</DialogTitle>
            <DialogDescription>Enter your Anthropic API key to use the chat feature</DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <Input
              type="password"
              value={apiKey}
              onChange={(e) => setApiKey(e.target.value)}
              placeholder="sk-ant-..."
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault()
                  handleSetApiKey()
                }
              }}
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setApiKeyDialogOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleSetApiKey} disabled={!apiKey.trim()}>
              Save
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
