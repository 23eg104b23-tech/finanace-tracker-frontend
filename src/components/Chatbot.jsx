import { useState, useRef, useEffect, useContext } from 'react';
import { Box, IconButton, Paper, Typography, TextField, Button, List, ListItem, ListItemText, CircularProgress, Fab } from '@mui/material';
import { AuthContext } from '../context/AuthContextBase';
import api from '../api/api';

const Chatbot = () => {
    const { currentUser } = useContext(AuthContext);
    const [open, setOpen] = useState(false);
    const [messages, setMessages] = useState([{ text: "Hi! I'm your AI finance assistant. Ask me anything about your spending.", sender: 'ai' }]);
    const [input, setInput] = useState('');
    const [loading, setLoading] = useState(false);
    const messagesEndRef = useRef(null);

    const scrollToBottom = () => {
        messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    };

    useEffect(() => {
        if (open) scrollToBottom();
    }, [messages, open]);

    if (!currentUser) return null;

    const toggleOpen = () => setOpen(!open);

    const handleSend = async () => {
        if (!input.trim()) return;
        
        const userText = input.trim();
        setMessages(prev => [...prev, { text: userText, sender: 'user' }]);
        setInput('');
        setLoading(true);

        try {
            const res = await api.post('/ai/chat', { question: userText });
            const aiText = res.data.message || "Sorry, I couldn't process that.";
            setMessages(prev => [...prev, { text: aiText, sender: 'ai' }]);
        } catch (error) {
            console.error("Chat error", error);
            setMessages(prev => [...prev, { text: "Network error or AI service unavailable.", sender: 'error' }]);
        } finally {
            setLoading(false);
        }
    };

    const handleKeyDown = (e) => {
        if (e.key === 'Enter') {
            e.preventDefault();
            handleSend();
        }
    };

    return (
        <Box sx={{ position: 'fixed', bottom: 20, right: 20, zIndex: 1000 }}>
            {open ? (
                <Paper elevation={6} sx={{ width: 320, height: 450, display: 'flex', flexDirection: 'column', overflow: 'hidden', borderRadius: 2 }}>
                    {/* Header */}
                    <Box sx={{ bgcolor: 'secondary.main', color: 'white', px: 2, py: 1.5, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <Typography variant="subtitle1" fontWeight="bold">AI Assistant</Typography>
                        <IconButton size="small" sx={{ color: 'white' }} onClick={toggleOpen}>
                            X
                        </IconButton>
                    </Box>
                    
                    {/* Message List */}
                    <List sx={{ flexGrow: 1, overflowY: 'auto', p: 2, bgcolor: '#f9f9f9', display: 'flex', flexDirection: 'column', gap: 1 }}>
                        {messages.map((msg, idx) => (
                            <Box key={idx} sx={{ alignSelf: msg.sender === 'user' ? 'flex-end' : 'flex-start', maxWidth: '80%' }}>
                                <Paper elevation={1} sx={{ 
                                    p: 1.5, 
                                    borderRadius: 2, 
                                    bgcolor: msg.sender === 'user' ? 'primary.light' : msg.sender === 'error' ? 'error.light' : 'white',
                                    color: msg.sender === 'user' || msg.sender === 'error' ? 'white' : 'text.primary'
                                }}>
                                    <Typography variant="body2" sx={{ whiteSpace: 'pre-wrap' }}>{msg.text}</Typography>
                                </Paper>
                            </Box>
                        ))}
                        {loading && (
                            <Box sx={{ alignSelf: 'flex-start', maxWidth: '80%' }}>
                                <Paper elevation={1} sx={{ p: 1.5, borderRadius: 2, bgcolor: 'white' }}>
                                    <CircularProgress size={20} />
                                </Paper>
                            </Box>
                        )}
                        <div ref={messagesEndRef} />
                    </List>
                    
                    {/* Input Area */}
                    <Box sx={{ p: 1, bgcolor: 'white', borderTop: '1px solid #e0e0e0', display: 'flex', gap: 1 }}>
                        <TextField 
                            fullWidth 
                            size="small" 
                            variant="outlined" 
                            placeholder="Ask a question..." 
                            value={input}
                            onChange={(e) => setInput(e.target.value)}
                            onKeyDown={handleKeyDown}
                        />
                        <Button variant="contained" color="primary" onClick={handleSend} disabled={loading || !input.trim()}>
                            Send
                        </Button>
                    </Box>
                </Paper>
            ) : (
                <Fab color="secondary" aria-label="chat" onClick={toggleOpen}>
                    💬
                </Fab>
            )}
        </Box>
    );
};

export default Chatbot;
