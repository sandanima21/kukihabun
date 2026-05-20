import React, { useContext, useState } from 'react';
import Header from '../../components/Header/Header';
import ExploreMenu from '../../components/ExploreMenu/ExploreMenu';
import FoodDisplay from '../../components/FoodDisplay/FoodDisplay';
import Contact from '../Contact/Contact';
import { StoreContext } from '../../context/StoreContext';

const Home = () => {
  const { user } = useContext(StoreContext);
  const [category, setCategory] = useState('All');
  const [search, setSearch] = useState('');

  if (user && user.role !== 'DELIVERY') {
    return <CustomerDashboard />;
  }

  return (
    <main>
      <section id="hero"><Header /></section>
      <section id="explore" style={{ background: 'var(--black)', paddingTop: '2rem', paddingBottom: '1rem' }}>
        <div className="container">
          <ExploreMenu category={category} setCategory={setCategory} searchText={search} setSearchText={setSearch} />
          <FoodDisplay category={category} searchText={search} />
        </div>
      </section>
      <section id="contact" style={{ background: 'var(--surface)' }}>
        <Contact embedded />
      </section>
    </main>
  );
};

const CustomerDashboard = () => {
  return (
    <div style={{ minHeight: 'calc(100vh - 70px)' }} />
  );
};

export default Home;
