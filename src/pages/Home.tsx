import Nav from '../components/Nav'
import Footer from '../components/Footer'
import ScrollScenes from '../components/ScrollScenes'
import Hero from '../sections/Hero'
import Work from '../sections/Work'
import About from '../sections/About'
import Experience from '../sections/Experience'
import Skills from '../sections/Skills'
import Contact from '../sections/Contact'

const loadScenes = () => import('../scroll/home')

export default function Home() {
  return (
    <>
      <Nav />
      <main id="main">
        <Hero />
        <Work />
        <About />
        <Experience />
        <Skills />
        <Contact />
      </main>
      <Footer />
      <ScrollScenes load={loadScenes} />
    </>
  )
}
