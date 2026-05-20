import React, { useState } from 'react'
import { Route, Routes } from 'react-router-dom'
import Sidebar from './components/Sidebar/Sidebar'
import Menubar from './components/Menubar/Menubar'
import Analytics from './pages/Analytics/Analytics'
import Orders from './pages/Orders/Orders'
import AvailableFoods from './pages/AvailableFoods/AvailableFoods'
import Users from './pages/Users/Users'
import Reviews from './pages/Reviews/Reviews'
import Chat from './pages/Chat/Chat'
import { ToastContainer } from 'react-toastify'

const App = () => {
  const [sidebarVisible, setSidebarVisible] = useState(true);
  const toggleSidebar = () => setSidebarVisible(!sidebarVisible);

  return (
    <div className="d-flex" id="wrapper">
      <Sidebar sidebarVisible={sidebarVisible} />
      <div id="page-content-wrapper">
        <Menubar toggleSidebar={toggleSidebar} />
        <ToastContainer theme="dark" />
        <div className="container-fluid">
          <Routes>
            <Route path='/' element={<Orders />} />
            <Route path='/analytics' element={<Analytics />} />
            <Route path='/orders' element={<Orders />} />
            <Route path='/foods' element={<AvailableFoods />} />
            <Route path='/users' element={<Users />} />
            <Route path='/reviews' element={<Reviews />} />
            <Route path='/chat' element={<Chat />} />
          </Routes>
        </div>
      </div>
    </div>
  );
};

export default App;
