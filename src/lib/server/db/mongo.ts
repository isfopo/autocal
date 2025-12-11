import { MongoClient, type Db } from 'mongodb';

const uri = process.env.MONGODB_URI ?? 'mongodb://localhost:27017';
const dbName = process.env.MONGODB_DB_NAME ?? 'autocal';

let cachedPromise: Promise<MongoClient> | undefined;
let cachedClient: MongoClient | undefined;

const isProd = process.env.NODE_ENV === 'production';

declare global {
	// eslint-disable-next-line no-var
	var _mongoClientPromise: Promise<MongoClient> | undefined;
}

const getClientPromise = () => {
	if (cachedClient) {
		return Promise.resolve(cachedClient);
	}

	if (!cachedPromise) {
		const client = new MongoClient(uri, {
			appName: 'autocal'
		});

		const connectPromise = client.connect().then((connected) => {
			cachedClient = connected;
			return connected;
		});

		cachedPromise = isProd ? connectPromise : (globalThis._mongoClientPromise ??= connectPromise);
	}

	return cachedPromise;
};

export const getMongoDb = async (): Promise<Db> => {
	const client = await getClientPromise();
	return client.db(dbName);
};

export const getMongoClient = async (): Promise<MongoClient> => getClientPromise();
