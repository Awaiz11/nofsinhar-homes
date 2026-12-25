import Link from 'next/link';
import { PLACES } from '@/lib/homes';
import { Logo } from './bits';
export default function Footer() {
  return (<footer className="foot"><div className="wrap cols">
    <div><Logo /><p>Nofsinhar means noon in Maltese, and it also means south: half the day, and the side the sun is on.</p><p style={{ marginTop: 14 }}>A concept by <a href="https://portfolio1-hazel-seven.vercel.app">Muhammad Aawaiz Ijaz</a>, designer and developer.</p></div>
    <nav aria-label="Places"><ul>{PLACES.map((p) => <li key={p.id}><Link href={`/homes?in=${p.id}`}>Homes in {p.name}</Link></li>)}</ul></nav>
    <div><small>The homes, prices and names on this site are invented, and so are the houses they stand in. The streets, hills, coast and sun are real. Nothing here can be rented or bought.</small><small>Map data © <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>, available under the Open Database Licence.</small><small>Hills from Copernicus DEM GLO-30, © DLR e.V. 2010–2014 and © Airbus Defence and Space GmbH 2014–2018, provided under the Copernicus DEM licence, cropped and reprojected.</small></div>
  </div></footer>);
}
