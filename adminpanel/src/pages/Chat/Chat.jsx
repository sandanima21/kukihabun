import React, { useEffect, useRef, useState } from 'react';
import { getConversations, getMessages, replyMessage, replyWithImage } from '../../services/chatService';
import { toast } from 'react-toastify';
import './Chat.css';

const Chat = () => {
  const [conversations, setConversations] = useState([]);
  const [selected, setSelected] = useState(null);
  const [messages, setMessages] = useState([]);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [imagePreview, setImagePreview] = useState(null);
  const [imageFile, setImageFile] = useState(null);
  const bottomRef = useRef(null);
  const fileInputRef = useRef(null);

  const loadConversations = async () => {
    try {
      const data = await getConversations();
      setConversations(data);
    } catch {
      toast.error('Failed to load conversations.');
    }
  };

  const loadMessages = async (conversationId) => {
    try {
      const data = await getMessages(conversationId);
      setMessages(data);
    } catch {
      setMessages([]);
    }
  };

  useEffect(() => { loadConversations(); }, []);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleSelect = (conv) => {
    setSelected(conv);
    loadMessages(conv.conversationId);
    setImageFile(null);
    setImagePreview(null);
    setText('');
  };

  const handleFileChange = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    setImageFile(file);
    setImagePreview(URL.createObjectURL(file));
  };

  const clearImage = () => {
    setImageFile(null);
    setImagePreview(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleSend = async () => {
    if ((!text.trim() && !imageFile) || !selected) return;
    setSending(true);
    try {
      let msg;
      if (imageFile) {
        msg = await replyWithImage(selected.conversationId, imageFile, text.trim());
        clearImage();
      } else {
        msg = await replyMessage(selected.conversationId, text.trim());
      }
      setMessages(prev => [...prev, msg]);
      setText('');
      loadConversations();
    } catch {
      toast.error('Failed to send reply.');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="py-4 px-3">
      <h4 className="mb-4 fw-bold">Customer Chats</h4>
      <div className="row" style={{ height: '72vh' }}>
        {/* Conversation list */}
        <div className="col-md-4" style={{ borderRight: '1px solid rgba(201,168,76,0.15)' }}>
          <div className="overflow-auto h-100">
            {conversations.length === 0 && (
              <p className="text-muted p-3">No conversations yet.</p>
            )}
            {conversations.map(conv => (
              <div
                key={conv.conversationId}
                className={`conv-item p-3 ${selected?.conversationId === conv.conversationId ? 'conv-active' : ''}`}
                onClick={() => handleSelect(conv)}
                style={{ cursor: 'pointer', borderBottom: '1px solid rgba(201,168,76,0.08)' }}
              >
                <div className="d-flex justify-content-between align-items-center">
                  <span className="fw-semibold small">{conv.customerName}</span>
                  {conv.unreadCount > 0 && (
                    <span className="badge bg-danger" style={{ fontSize: '0.65rem' }}>{conv.unreadCount}</span>
                  )}
                </div>
                <small className="text-muted text-truncate d-block" style={{ maxWidth: 200 }}>{conv.lastMessage}</small>
                <small className="text-muted" style={{ fontSize: '0.65rem' }}>
                  {new Date(conv.lastMessageAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                </small>
              </div>
            ))}
          </div>
        </div>

        {/* Message area */}
        <div className="col-md-8 d-flex flex-column ps-3">
          {!selected ? (
            <div className="flex-fill d-flex align-items-center justify-content-center text-muted">
              <div className="text-center">
                <i className="bi bi-chat-left-dots" style={{ fontSize: '2.5rem', color: 'rgba(201,168,76,0.3)' }}></i>
                <p className="mt-2 small">Select a conversation to reply</p>
              </div>
            </div>
          ) : (
            <>
              <div className="pb-2 mb-2 fw-semibold d-flex align-items-center gap-2"
                style={{ borderBottom: '1px solid rgba(201,168,76,0.15)' }}>
                <i className="bi bi-person-circle" style={{ color: 'var(--gold)' }}></i>
                {selected.customerName}
              </div>
              <div className="flex-fill overflow-auto admin-chat-body">
                {messages.map(msg => (
                  <div
                    key={msg.id}
                    className={`d-flex mb-3 ${msg.senderRole === 'OWNER' ? 'justify-content-end' : 'justify-content-start'}`}
                  >
                    <div className={`chat-bubble ${msg.senderRole === 'OWNER' ? 'owner' : 'customer'}`}>
                      <div className="chat-sender mb-1">
                        {msg.senderRole === 'OWNER' ? 'You (Shop Owner)' : msg.senderName}
                      </div>
                      {msg.imageUrl && (
                        <a href={msg.imageUrl} target="_blank" rel="noreferrer">
                          <img
                            src={msg.imageUrl}
                            alt="shared"
                            style={{ maxWidth: 200, maxHeight: 180, borderRadius: 8, display: 'block', marginBottom: msg.content ? 6 : 0 }}
                          />
                        </a>
                      )}
                      {msg.content && <span>{msg.content}</span>}
                      <div className="chat-time">
                        {new Date(msg.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </div>
                    </div>
                  </div>
                ))}
                <div ref={bottomRef} />
              </div>

              {/* Image preview */}
              {imagePreview && (
                <div className="d-flex align-items-center gap-2 mb-2 p-2 rounded" style={{ background: '#1e1e1e', border: '1px solid rgba(201,168,76,0.2)' }}>
                  <img src={imagePreview} alt="preview" style={{ height: 52, borderRadius: 6, objectFit: 'cover' }} />
                  <span className="small text-muted flex-fill">{imageFile?.name}</span>
                  <button className="btn btn-sm btn-outline-danger" onClick={clearImage}>
                    <i className="bi bi-x"></i>
                  </button>
                </div>
              )}

              <div className="input-group mt-1">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  style={{ display: 'none' }}
                  onChange={handleFileChange}
                />
                <button
                  className="btn btn-outline-secondary"
                  onClick={() => fileInputRef.current?.click()}
                  title="Attach image"
                  style={{ borderColor: 'rgba(201,168,76,0.2)' }}
                >
                  <i className="bi bi-image"></i>
                </button>
                <input
                  type="text"
                  className="form-control"
                  placeholder={imageFile ? 'Add a caption (optional)...' : 'Type your reply...'}
                  value={text}
                  onChange={e => setText(e.target.value)}
                  onKeyDown={e => e.key === 'Enter' && !e.shiftKey && handleSend()}
                />
                <button
                  className="btn btn-primary"
                  onClick={handleSend}
                  disabled={sending || (!text.trim() && !imageFile)}
                >
                  {sending
                    ? <span className="spinner-border spinner-border-sm"></span>
                    : <i className="bi bi-send-fill"></i>}
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};

export default Chat;
