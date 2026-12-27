import Navbar from '../components/layout/Navbar'
import Hero from '../components/landing/Hero'
import Features from '../components/landing/Features'
import ForgePath from '../components/landing/ForgePath'
import Footer from '../components/layout/Footer'

function Home() {
  return (
    <div className="min-h-screen bg-slate-950">
      <Navbar />
      <Hero />
      <Features />
      <ForgePath />
      <Footer />
    </div>
  )
}

export default Home