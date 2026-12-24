import { useState } from 'react';
import { api } from '../../api/client.js';

const ICONS = [[/biryani|rice/i, '🍛'], [/dosa|paratha|bhature/i, '🫓'], [/noodle/i, '🍜'], [/salad|sprout/i, '🥗'],
  [/chicken|mutton|rogan/i, '🍗'], [/fish|prawn|crab/i, '🦐'], [/brownie|jamun|custard|rasmalai|chikki/i, '🍰'], [/paneer|dal|curry/i, '🥘'], [/idli|vada|upma|khichdi|chaat|puri|pav|dabeli|thali/i, '🥣'],];
const icon = (name) => ICONS.find(([re]) => re.test(name))?.[1] ?? '🍽️';


// Both search results and suggestions become the same list of groups
export function toGroups(data) {
  if (data.restaurants) return data.restaurants;
  return [['Your usual', data.usual], ['Picks for now', data.picks]]
    .filter(([, dishes]) => dishes?.length)
    .map(([name, dishes]) => ({ id: name, name, dishes }));
}

export default function DishCards({ groups, onAdded }) {
  const [active, setActive] = useState(0);
  const [dish, setDish] = useState(null);
  const [qty, setQty] = useState(1);
  const [note, setNote] = useState('');
  const group = groups[active] ?? groups[0];

  async function add() {
    try {
      await api('/cart/items', { method: 'PUT', body: { dishId: dish.id, qty } });
      setDish(null);
      onAdded();
    } catch (e) {
      setNote(e.message);
    }
  }

  return (
    <div className="picker">
      <div className="chips">
        {groups.map((g, i) => (
          <button key={g.id} className={i === active ? 'chip on' : 'chip'} onClick={() => setActive(i)}>{g.name}</button>
        ))}
      </div>
      <div className="cards">
        {group.dishes.map((d) => (
          <button key={d.id} className="dish" onClick={() => { setDish(d); setQty(1); setNote(''); }}>
            <span className="art">{icon(d.name)}</span>
            <span>{d.name}</span>
            <b>₹{d.price}</b>
          </button>
        ))}
      </div>
      {dish && (
        <div className="overlay" onClick={() => setDish(null)}>
          <div className="sheet" role="dialog" aria-label={dish.name} onClick={(e) => e.stopPropagation()}>
            <button className="quiet close" aria-label="Close" onClick={() => setDish(null)}>✕</button>
            <span className="art big">{icon(dish.name)}</span>
            <h2>{dish.name}</h2>
            <p className="muted">{dish.restaurantName ?? group.name}</p>
            <div className="facts">
              <span>Rating<b>★ {dish.rating}</b></span>
              <span>Delivery<b>{dish.etaMin} min</b></span>
              {dish.spiceLevel !== undefined && <span>Spice<b>{dish.spiceLevel}/5</b></span>}
            </div>
            {dish.allergens && <p className="muted">Allergens: {dish.allergens.join(', ').replaceAll('_', ' ') || 'none listed'}</p>}
            <div className="line">
              <span className="row">
                <button className="quiet" aria-label="One less" onClick={() => setQty(Math.max(1, qty - 1))}>−</button>
                {qty}
                <button className="quiet" aria-label="One more" onClick={() => setQty(Math.min(20, qty + 1))}>+</button>
              </span>
              <button onClick={add}>Add to cart · ₹{dish.price * qty}</button>
            </div>
            {note && <p role="alert">{note}</p>}
          </div>
        </div>
      )}
    </div>
  );
}