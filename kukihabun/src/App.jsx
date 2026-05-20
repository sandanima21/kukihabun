import React, { useContext, useState } from 'react'
import { Routes, Route, useLocation } from 'react-router-dom'
import { ToastContainer } from 'react-toastify'
import 'react-toastify/dist/ReactToastify.css'
import Menubar from './components/Menubar/Menubar'
import WelcomePopup from './components/WelcomePopup/WelcomePopup'
import FloatingChat from './components/FloatingChat/FloatingChat'
import Home from './pages/Home/Home'
import Cart from './pages/Cart/Cart'
import Orders from './pages/Orders/Orders'
import Profile from './pages/Profile/Profile'
import Chat from './pages/Chat/Chat'
import DeliveryDashboard from './pages/Delivery/DeliveryDashboard'
import FoodDetails from './pages/FoodDetails/FoodDetails'
import SignIn from './pages/SignIn/SignIn'
import ChangePassword from './pages/ChangePassword/ChangePassword'
import Explore from './pages/Explore/Explore'
import Contact from './pages/Contact/Contact'
import { StoreContext } from './context/StoreContext'

const PrivacyPolicy = React.lazy(() => import('./pages/Legal/PrivacyPolicy'))
const TermsOfService = React.lazy(() => import('./pages/Legal/TermsOfService'))

const HIDE_NAVBAR = ['/signin', '/change-password'];

const App = () => {
  const { user } = useContext(StoreContext)
  const location = useLocation()
  const [showWelcome, setShowWelcome] = useState(false)
  const [welcomeUser, setWelcomeUser] = useState(null)

  const handleLoginSuccess = (userData) => {
    setWelcomeUser(userData)
    setShowWelcome(true)
  }

  const hideNav = HIDE_NAVBAR.includes(location.pathname)

  return (
    <div>
      {!hideNav && <Menubar onLoginSuccess={handleLoginSuccess} />}
      <ToastContainer
        position="top-right"
        autoClose={3000}
        theme="dark"
        toastStyle={{ background: '#1e1e1e', color: '#f0ece0', border: '1px solid rgba(201,168,76,0.2)' }}
      />
      {showWelcome && welcomeUser && (
        <WelcomePopup user={welcomeUser} onDone={() => setShowWelcome(false)} />
      )}
      <FloatingChat />
      <Routes>
        <Route path='/' element={<Home />} />
        <Route path='/signin' element={<SignIn />} />
        <Route path='/change-password' element={<ChangePassword />} />
        <Route path='/explore' element={<Explore />} />
        <Route path='/contact' element={<Contact />} />
        <Route path='/cart' element={<Cart />} />
        <Route path='/orders' element={<Orders />} />
        <Route path='/profile' element={<Profile />} />
        <Route path='/chat' element={<Chat />} />
        <Route path='/delivery' element={<DeliveryDashboard />} />
        <Route path='/food/:id' element={<FoodDetails />} />
        <Route path='/privacy' element={<React.Suspense fallback={null}><PrivacyPolicy /></React.Suspense>} />
        <Route path='/terms' element={<React.Suspense fallback={null}><TermsOfService /></React.Suspense>} />
      </Routes>
    </div>
  )
}

export default App
