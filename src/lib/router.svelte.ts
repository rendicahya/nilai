// Router berbasis hash, cocok untuk GitHub Pages (tanpa rewrite server).
// #/                      pohon folder dan kelas
// #/kelas/<id>/<hal...>   halaman di dalam kelas
// #/praktikum/<pid>/<hal...>   praktikum kelas dosen lain, dibuka sebagai asisten

class Router {
	path = $state(baca());

	constructor() {
		window.addEventListener('hashchange', () => (this.path = baca()));
	}

	get bagian() {
		return this.path.split('/').filter(Boolean);
	}

	pergi(p: string) {
		location.hash = '#' + p;
	}
}

function baca() {
	return decodeURIComponent(location.hash.replace(/^#/, '')) || '/';
}

export const router = new Router();
