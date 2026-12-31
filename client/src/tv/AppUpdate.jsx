// Only in the downloaded app (desktop/), and only on the game list: a newer
// version is out. The link opens in the normal browser.
import { useEffect, useState } from 'react';

export default function AppUpdate() {
  const [update, setUpdate] = useState(null); // { version, url }
  useEffect(() => {
    let here = true;
    window.panicApp?.update().then((u) => { if (here) setUpdate(u); }, () => {});
    return () => { here = false; };
  }, []);
  return update && <a className="app-update" href={update.url} target="_blank" rel="noreferrer">Version {update.version} is out. <b>Download it</b></a>;
}
