import React from 'react'
import { useState,useEffect } from 'react' 


function App() {
  const [message,setMessage]=useState("0")

  useEffect(()=>{
    fetch("http://http://189.72.188.202:4000/api/message")
    .then((res)=>res.json())
    .then((data)=>setMessage(data.message))
  },[])

  return (
    <div>
      <h1>Welcome to frontend</h1>
      <h2>data:{message}</h2>
    </div>
  )
}

export default App