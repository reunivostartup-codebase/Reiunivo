import { useCallback, useEffect, useState } from 'react';
import { useApp } from '../context/AppContext';
import { getSettingsApi, saveSettingsApi } from '../services/apiCalls';
import { DESIGN_DEFAULTS, LOSTFOUND_DEFAULTS, PRINT_DEFAULTS, PRINT_JOBS_DEFAULTS } from '../constants/studioDefaults';

const DEFAULTS = { lostfound: LOSTFOUND_DEFAULTS, design: DESIGN_DEFAULTS, print: PRINT_DEFAULTS, printJobs: PRINT_JOBS_DEFAULTS };

// Studio settings from the API, merged over the defaults. Until they load (or if loading fails) the defaults are used,
// so a finder page never waits on them. save() is admin only and throws an ApiError on failure.
export default function useSettings(name) {
  const { user } = useApp();
  const [value, setValue] = useState(DEFAULTS[name]);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let live = true;
    getSettingsApi(name)
      .then(({ value: saved }) => live && saved && setValue({ ...DEFAULTS[name], ...saved }))
      .catch(() => {})
      .finally(() => live && setLoaded(true));
    return () => { live = false; };
  }, [name]);

  const save = useCallback(async (next) => {
    const { value: saved } = await saveSettingsApi(name, next, user?.id);
    setValue({ ...DEFAULTS[name], ...saved });
  }, [name, user?.id]);

  return { value, loaded, save };
}
