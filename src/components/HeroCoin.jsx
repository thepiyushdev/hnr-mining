import '../maximal.css';
/* Spinning 3D coin for the balance hero (CSS only: one rotating element). Place inside a `relative overflow-hidden` card. */
export default function HeroCoin(){
  return <div aria-hidden className="hnr-coin3d absolute right-5 top-[64px] w-[66px] h-[66px] pointer-events-none">
    <div className="hnr-coin-spin"><span className="hnr-coin-face">
      <svg viewBox="0 0 24 24" width="30" height="30" fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" style={{filter:'none'}}><path d="M7 5v14M17 5v14M7 12h10"/></svg></span></div>
    <span className="hnr-coin-shadow"/></div>;
}
