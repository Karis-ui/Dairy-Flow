import { ArrowDown, ArrowRight, ArrowUpRight, Check, ChevronRight, Droplets, Factory, Leaf, Milk, ShieldCheck, Snowflake, Store } from "lucide-react";
import { Link } from "react-router-dom";
import PublicHeader from "../components/PublicHeader.jsx";
import SiteFooter from "../components/SiteFooter.jsx";

const chain = [
  { title: "The farmer", description: "Every litre starts with the people who care for the herd.", icon: Leaf, tone: "farm" },
  { title: "The collection point", description: "A fair, reliable handoff where every delivery counts.", icon: Droplets, tone: "collection" },
  { title: "The chilling center", description: "The cold chain that keeps freshness moving.", icon: Snowflake, tone: "chilling" },
  { title: "The processor", description: "Quality milk, carefully made into everyday goodness.", icon: Factory, tone: "processor" },
  { title: "Your local shop", description: "Fresh dairy, closer to home and ready to share.", icon: Store, tone: "retail" }
];

export default function HomePage() {
  return (
    <div className="public-site">
      <PublicHeader />
      <main>
        <section className="home-hero">
          <div className="hero-copy"><span className="hero-kicker"><i /> A better kind of dairy chain</span><h1>Good dairy has<br />a <em>whole story.</em></h1><p>From the first milking to your morning cup, DairyFlow connects the people and places behind every fresh drop.</p><div className="hero-actions"><Link className="hero-primary" to="/shop">Find your fresh <ArrowRight size={17} /></Link><Link className="hero-secondary" to="/login">I’m part of the dairy chain <ArrowUpRight size={15} /></Link></div><div className="hero-trust"><div className="trust-avatars"><span>PM</span><span>GW</span><span>DO</span><span>+</span></div><span>Made together with <strong>1,200+ local farmers</strong></span></div></div>
          <div className="hero-art" aria-label="Fresh milk bottle illustration">
            <div className="hero-orbit orbit-one" /><div className="hero-orbit orbit-two" />
            <div className="hero-sun" /><div className="hero-leaf leaf-one" /><div className="hero-leaf leaf-two" />
            <div className="hero-bottle"><div className="bottle-cap" /><div className="bottle-neck" /><div className="bottle-body"><span className="bottle-label-top">GREENFIELDS</span><Milk size={31} /><strong>FRESH<br />DAILY</strong><small>farm to fridge</small></div></div>
            <div className="hero-art-note note-source"><span className="note-icon"><Leaf size={15} /></span><span><strong>From local farms</strong><small>Collected fresh today</small></span><i className="note-status" /></div>
            <div className="hero-art-note note-quality"><span className="note-icon"><ShieldCheck size={16} /></span><span><strong>Quality checked</strong><small>Every batch, every time</small></span></div>
            <div className="hero-art-caption">GOODNESS, IN EVERY DROP <span>✳</span></div>
          </div>
          <a className="hero-scroll" href="#how-it-works"><span>SCROLL TO THE STORY</span><ArrowDown size={14} /></a>
        </section>

        <section className="proof-bar" aria-label="DairyFlow in numbers"><div><strong>1,284</strong><span>farmers growing with us</span></div><i /><div><strong>12</strong><span>collection points connected</span></div><i /><div><strong>96.8%</strong><span>milk quality pass rate</span></div><i /><div><strong>100%</strong><span>traceable, farm to fridge</span></div></section>

        <section className="story-section content-section" id="how-it-works">
          <div className="section-intro"><span className="section-kicker">ONE CONNECTED JOURNEY</span><h2>Every handoff matters.<br /><em>We make it count.</em></h2><p>Good dairy doesn’t happen in one place. It’s a chain of people who show up, do things right, and pass something good along.</p></div>
          <div className="chain-list">{chain.map(({ title, description, icon: Icon, tone }, index) => <article className="chain-card" key={title}><span className={`chain-icon ${tone}`}><Icon size={20} /></span><span className="chain-step">0{index + 1}</span><div><h3>{title}</h3><p>{description}</p></div><ChevronRight size={17} /></article>)}</div>
          <Link className="text-arrow" to="/login">See how your work fits in <ArrowRight size={16} /></Link>
        </section>

        <section className="mission-section"><div className="mission-picture"><div className="mission-circle"><Milk size={43} /><span>FRESH<br />FROM HERE</span></div><div className="mission-stamp"><span>LOCAL</span><strong>✳</strong><span>MATTERS</span></div><div className="mission-note">KINDNESS IN<br />EVERY LITRE</div></div><div className="mission-copy"><span className="section-kicker">THE DAIRYFLOW DIFFERENCE</span><h2>Closer connections.<br /><em>Better every day.</em></h2><p>When farmers get a fair deal, milk gets handled with care, and local shops know what’s arriving, everyone wins. DairyFlow gives each person in the chain a clearer view and a better way to work together.</p><div className="mission-benefits"><div><span><Check size={15} /></span><div><strong>Fairer for farmers</strong><small>Clear deliveries, transparent quality, dependable payments.</small></div></div><div><span><Check size={15} /></span><div><strong>Fresher for families</strong><small>Traceable batches and a cold chain that keeps its promise.</small></div></div></div><Link className="text-arrow" to="/#our-network">Meet the people behind it <ArrowRight size={16} /></Link></div></section>

        <section className="network-section content-section" id="our-network"><div className="section-intro"><span className="section-kicker">A CHAIN THAT CARES</span><h2>There’s a place for<br /><em>you in the story.</em></h2><p>Whether you’re caring for cows, checking a batch, or filling a fridge, your work is part of something bigger.</p></div><div className="network-cards">
          {[{ title: "I’m a farmer", detail: "See deliveries, milk quality, and payments.", icon: Leaf, role: "farmer" }, { title: "I collect milk", detail: "Keep intake, quality checks, and handoffs in sync.", icon: Droplets, role: "collection" }, { title: "I manage a chilling center", detail: "Monitor tanks, temperatures, and incoming loads.", icon: Snowflake, role: "chilling" }, { title: "I process dairy", detail: "Connect receiving, production, stock, and orders.", icon: Factory, role: "processor" }, { title: "I run a local shop", detail: "Order fresh products and follow deliveries.", icon: Store, role: "retailer" }].map(({ title, detail, icon: Icon, role }, index) => <Link className="network-card" to={`/workspace/${role}/overview`} key={role}><span className="network-card-number">0{index + 1}</span><span className="network-card-icon"><Icon size={21} /></span><h3>{title}</h3><p>{detail}</p><span className="network-card-link">Your workspace <ArrowUpRight size={15} /></span></Link>)}
        </div></section>

        <section className="home-shop-cta"><div className="shop-cta-art"><div className="cta-bottle bottle-small" /><div className="cta-bottle bottle-tall" /><span>FRESH, LOCAL,<br />FULL OF GOOD.</span></div><div><span className="section-kicker">A LITTLE GOODNESS, CLOSE BY</span><h2>Good mornings<br />start <em>close to home.</em></h2><p>Find fresh milk, yoghurt, and more from the dairy makers who keep your neighbourhood nourished.</p><Link className="hero-primary" to="/shop">Shop local dairy <ArrowRight size={17} /></Link></div></section>
      </main>
      <SiteFooter />
    </div>
  );
}
