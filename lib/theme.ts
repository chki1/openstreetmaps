// Сэдвийн (цайвар/харанхуй) нийтлэг тогтмолууд. Server (layout) болон client (ThemeSwitcher) хоёулаа ашиглана.

export const THEME_STORAGE_KEY = "theme";
export const DARK_QUERY = "(prefers-color-scheme: dark)";

/** <head>-д байрлах script: хуудас зурагдахаас өмнө <html data-theme>-г тохируулна (анивчихаас сэргийлнэ). */
export const THEME_INIT_SCRIPT = `(function(){try{var p=localStorage.getItem("${THEME_STORAGE_KEY}");if(p!=="light"&&p!=="dark")p="system";var d=document.documentElement;d.dataset.themePref=p;d.dataset.theme=p==="dark"||(p==="system"&&window.matchMedia("${DARK_QUERY}").matches)?"dark":"light";}catch(e){}})();`;
