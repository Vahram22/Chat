import React, { useState, useEffect, useRef } from 'react';
import axios from 'axios';
import './App.css';

function App() {
  const [user, setUser] = useState(null);
  const [isRegistering, setIsRegistering] = useState(false);
  const [formData, setFormData] = useState({ username: '', email: '', password: '' });
  const [input, setInput] = useState('');
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(false);

  // Օգտագործում ենք useRef, որպեսզի չատը ավտոմատ իջնի ներքև
  const messagesEndRef = useRef(null);
  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const fetchChatHistory = async (userId) => {
    try {
      const res = await axios.get(`http://34.229.151.29:5000/chat-history/${userId}`);
      setMessages(res.data);
    } catch (err) {
      console.error("Պատմությունը բեռնելիս սխալ տեղի ունեցավ:", err);
    }
  };

  const handleAuth = async (e) => {
    e.preventDefault();
    const endpoint = isRegistering ? '/register' : '/login';
    try {
      const res = await axios.post(`http://34.229.151.29:5000${endpoint}`, formData);

      if (isRegistering) {
        // Եթե գրանցվում է`
        alert("Գրանցումը հաջողվեց: Խնդրում ենք ստուգել ձեր էլեկտրոնային հասցեն և հաստատել այն մուտք գործելուց առաջ:");
        setIsRegistering(false); // Տեղափոխում ենք Մուտքի (Login) էջ
        // Ոչ մի դեպքում չենք անում setUser, որպեսզի չատը չբացվի
      } else {
        // Եթե մուտք է գործում (Login)`
        const userData = { id: res.data.id, username: res.data.username };
        setUser(userData);
        fetchChatHistory(userData.id);
        alert("Բարի գալուստ!");
      }
    } catch (err) {
      // Սերվերը կուղարկի սխալ, եթե մաիլը հաստատված չէ (is_verified = 0)
      alert(err.response?.data || "Սխալ տվյալներ");
    }
  };

  const sendMessage = async () => {
    if (!input.trim() || !user) return;

    const userMsg = { role: 'user', content: input };
    const newMessages = [...messages, userMsg];

    setMessages(newMessages);
    setInput('');
    setLoading(true);

    try {
      // Ուղարկում ենք userId-ն, որը server.js-ը օգտագործելու է SQL-ում որպես user_id
      const response = await axios.post('http://34.229.151.29:5000/chat', {
        messages: newMessages,
        userId: user.id
      });

      // Սերվերից ստանում ենք { role: 'assistant', content: '...' }
      setMessages(prev => [...prev, response.data]);
    } catch (error) {
      console.error(error);
      alert("Կապի սխալ սերվերի հետ");
    } finally {
      setLoading(false);
    }
  };

  if (!user) {
    return (
      <div className="Register">
        <div className='Left_div'>
          <button className='Left_button' onClick={() => setIsRegistering(!isRegistering)}>
            {isRegistering ? "Մուտք" : "Գրանցվել"}
          </button>
        </div>
        <div className='R_div'>
          <h2 style={{ cursor: "default" }}>
            {isRegistering ? "Գրանցում" : "Մուտք"}
          </h2>
          <form className='RForm' onSubmit={handleAuth}>
            {isRegistering && (
              <input
                className='Name'
                placeholder=" Անուն"
                onChange={e => setFormData({ ...formData, username: e.target.value })}
                required
              />
            )}
            <input
              className='email'
              type="email"
              placeholder=" Էլ. հասցե"
              onChange={e => setFormData({ ...formData, email: e.target.value })}
              required
            />
            <input
              className='password'
              type="password"
              placeholder=" Գաղտնաբառ"
              onChange={e => setFormData({ ...formData, password: e.target.value })}
              required
            />
            <button className='R_button' type="submit">{isRegistering ? "Գրանցվել" : "Մուտք գործել"}</button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="chat-container">
      <header>
        🌱 Հոգեբանական Աջակից AI (Օգտատեր՝ {user.username})
        <button onClick={() => { setUser(null); setMessages([]) }} className="logout-btn">Ելք</button>
      </header>
      <div className="chat-box">
        {messages.map((msg, i) => (
          <div key={i} className={`message ${msg.role}`}>{msg.content}</div>
        ))}
        {loading && <div className="loading">Մտածում եմ...</div>}
        <div ref={messagesEndRef} />
      </div>
      <div className="input-area">
        <input className='Chat_input'
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyPress={(e) => e.key === 'Enter' && sendMessage()}
          placeholder=" Ինչպե՞ս ես քեզ զգում..."
        />
        <button className='Send_button' onClick={sendMessage} disabled={loading}>⬆</button>
      </div>
    </div>
  );
}

export default App;