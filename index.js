const http = require('http');
const fs = require('fs');
const path = require('path');
const express = require('express');
const multer = require('multer');
const { Command } = require('commander');
const swaggerUi = require('swagger-ui-express');
const swaggerJsdoc = require('swagger-jsdoc');

const program = new Command();

program
  .requiredOption('-h, --host <host>', 'Хост сервера')
  .requiredOption('-p, --port <port>','Порт сервера',(value) => parseInt(value, 10))
  .requiredOption('-c, --cache <dir>', 'Каталог для кешу (БД та фото)');
program.parse(process.argv);

const options = program.opts();
const HOST = options.host;
const PORT = options.port;
const CACHE_DIR = path.resolve(options.cache);
const PHOTOS_DIR = path.join(CACHE_DIR, 'photos');
const DB_FILE = path.join(CACHE_DIR, 'inventory.json');

if (!fs.existsSync(CACHE_DIR)) {
  fs.mkdirSync(CACHE_DIR, { recursive: true });
}
if (!fs.existsSync(PHOTOS_DIR)) {
  fs.mkdirSync(PHOTOS_DIR, { recursive: true });
}

function loadInventory() {
  try {
    const data = fs.readFileSync(DB_FILE, 'utf8');
    return JSON.parse(data);
  } catch {
    return [];
  }
}

function saveInventory(items) {
  fs.writeFileSync(DB_FILE, JSON.stringify(items, null, 2), 'utf8');
}

let inventory = loadInventory();
function generateId() {
  const maxId = inventory.reduce(
    (max, item) => Math.max(max, Number(item.id)),
    0
  );
  return String(maxId + 1);
}

const app = express();

app.use(express.json());
app.use(express.urlencoded({ extended: false }));

const upload = multer({ dest: PHOTOS_DIR });

const swaggerOptions = {
  definition: {
    openapi: '3.0.0',
    info: {
      title: 'API сервісу інвентаризації',
      version: '1.0.0',
      description: 'Простий сервіс інвентаризації для Лабораторної роботи №6'
    },
    servers: [
      {
        url: `http://${HOST}:${PORT}`
      }
    ],
    paths: {
      '/register': {
        post: {
          summary: 'Зареєструвати новий об’єкт інвентарю',
          requestBody: {
            required: true,
            content: {
              'multipart/form-data': {
                schema: {
                  type: 'object',
                  properties: {
                    inventory_name: {
                      type: 'string',
                      description: "Назва об'єкта (обов'язково)"
                    },
                    description: {
                      type: 'string',
                      description: 'Опис об’єкта'
                    },
                    photo: {
                      type: 'string',
                      format: 'binary',
                      description: 'Файл фото об’єкта'
                    }
                  },
                  required: ['inventory_name']
                }
              }
            }
          },
          responses: {
            201: { description: 'Об’єкт інвентарю створено' },
            400: { description: 'Відсутня назва об’єкта' }
          }
        }
      },
      '/inventory': {
        get: {
          summary: 'Отримати всі об’єкти інвентарю',
          responses: {
            200: {
              description: 'Список усіх об’єктів інвентарю у форматі JSON'
            }
          }
        }
      },
      '/inventory/{id}': {
        get: {
          summary: 'Отримати об’єкт інвентарю за ID',
          parameters: [
            {
              in: 'path',
              name: 'id',
              required: true,
              schema: { type: 'string' },
              description: 'ID об’єкта інвентарю'
            }
          ],
          responses: {
            200: { description: 'Об’єкт інвентарю знайдено' },
            404: { description: 'Об’єкт інвентарю не знайдено' }
          }
        },
        put: {
          summary: 'Оновити назву та/або опис об’єкта інвентарю',
          parameters: [
            {
              in: 'path',
              name: 'id',
              required: true,
              schema: { type: 'string' },
              description: 'ID об’єкта інвентарю'
            }
          ],
          requestBody: {
            required: true,
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    inventory_name: {
                      type: 'string',
                      description: 'Нова назва об’єкта'
                    },
                    description: {
                      type: 'string',
                      description: 'Новий опис об’єкта'
                    }
                  }
                }
              }
            }
          },
          responses: {
            200: { description: 'Об’єкт інвентарю оновлено' },
            404: { description: 'Об’єкт інвентарю не знайдено' }
          }
        },
        delete: {
          summary: 'Видалити об’єкт інвентарю за ID',
          parameters: [
            {
              in: 'path',
              name: 'id',
              required: true,
              schema: { type: 'string' },
              description: 'ID об’єкта інвентарю'
            }
          ],
          responses: {
            200: { description: 'Об’єкт інвентарю видалено' },
            404: { description: 'Об’єкт інвентарю не знайдено' }
          }
        }
      },
      '/inventory/{id}/photo': {
        get: {
          summary: 'Отримати фото об’єкта інвентарю',
          parameters: [
            {
              in: 'path',
              name: 'id',
              required: true,
              schema: { type: 'string' },
              description: 'ID об’єкта інвентарю'
            }
          ],
          responses: {
            200: { description: 'JPEG-зображення з фото об’єкта' },
            404: { description: 'Об’єкт або фото не знайдено' }
          }
        },
        put: {
          summary: 'Оновити фото об’єкта інвентарю',
          parameters: [
            {
              in: 'path',
              name: 'id',
              required: true,
              schema: { type: 'string' },
              description: 'ID об’єкта інвентарю'
            }
          ],
          requestBody: {
            required: true,
            content: {
              'multipart/form-data': {
                schema: {
                  type: 'object',
                  properties: {
                    photo: {
                      type: 'string',
                      format: 'binary',
                      description: 'Нове фото для об’єкта'
                    }
                  },
                  required: ['photo']
                }
              }
            }
          },
          responses: {
            200: { description: 'Фото об’єкта оновлено' },
            400: { description: 'Відсутній файл фото' },
            404: { description: 'Об’єкт інвентарю не знайдено' }
          }
        }
      },
      '/search': {
        post: {
          summary: 'Пошук об’єкта інвентарю за ID (через форму)',
          requestBody: {
            required: true,
            content: {
              'application/x-www-form-urlencoded': {
                schema: {
                  type: 'object',
                  properties: {
                    id: {
                      type: 'string',
                      description: 'ID об’єкта інвентарю для пошуку'
                    },
                    has_photo: {
                      type: 'string',
                      description:
                        'Якщо присутнє і фото існує — додати URL фото до опису об’єкта'
                    }
                  },
                  required: ['id']
                }
              }
            }
          },
          responses: {
            200: {
              description: 'Об’єкт інвентарю знайдено та повернуто'
            },
            404: { description: 'Об’єкт інвентарю не знайдено' }
          }
        }
      }
    }
  },
  apis: []
};

const swaggerSpec = swaggerJsdoc(swaggerOptions);
app.use('/docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec));

function methodGuard(allowed) {
  return (req, res, next) => {
    if (!allowed.includes(req.method)) {
      return res.status(405).send('Метод не дозволено');
    }
    next();
  };
}

app.all('/register', methodGuard(['POST']));
app.post('/register', upload.single('photo'), (req, res) => {
  const { inventory_name, description } = req.body;

  if (!inventory_name || inventory_name.trim() === '') {
    return res
      .status(400)
      .json({ error: "Поле 'inventory_name' є обов'язковим" });
  }

  const id = generateId();
  const photoFilename = req.file ? req.file.filename : null;

  const item = {
    id,
    inventory_name,
    description: description || '',
    photoFilename
  };

  inventory.push(item);
  saveInventory(inventory);

  const photoUrl = photoFilename
    ? `${req.protocol}://${req.get('host')}/inventory/${id}/photo`
    : null;

  return res.status(201).json({
    id,
    inventory_name: item.inventory_name,
    description: item.description,
    photo_url: photoUrl
  });
});

app.all('/inventory', methodGuard(['GET']));
app.get('/inventory', (req, res) => {
  const list = inventory.map((item) => {
    const photoUrl = item.photoFilename
      ? `${req.protocol}://${req.get('host')}/inventory/${item.id}/photo`
      : null;

    return {
      id: item.id,
      inventory_name: item.inventory_name,
      description: item.description,
      photo_url: photoUrl
    };
  });

  res.status(200).json(list);
});

app.all('/inventory/:id', methodGuard(['GET', 'PUT', 'DELETE']));

app.get('/inventory/:id', (req, res) => {
  const item = inventory.find((i) => i.id === req.params.id);
  if (!item) {
    return res.status(404).json({ error: 'Не знайдено' });
  }

  const photoUrl = item.photoFilename
    ? `${req.protocol}://${req.get('host')}/inventory/${item.id}/photo`
    : null;

  res.status(200).json({
    id: item.id,
    inventory_name: item.inventory_name,
    description: item.description,
    photo_url: photoUrl
  });
});

app.put('/inventory/:id', (req, res) => {
  const item = inventory.find((i) => i.id === req.params.id);
  if (!item) {
    return res.status(404).json({ error: 'Не знайдено' });
  }

  const { inventory_name, description } = req.body;

  if (inventory_name !== undefined) {
    item.inventory_name = inventory_name;
  }
  if (description !== undefined) {
    item.description = description;
  }

  saveInventory(inventory);

  const photoUrl = item.photoFilename
    ? `${req.protocol}://${req.get('host')}/inventory/${item.id}/photo`
    : null;

  res.status(200).json({
    id: item.id,
    inventory_name: item.inventory_name,
    description: item.description,
    photo_url: photoUrl
  });
});

app.delete('/inventory/:id', (req, res) => {
  const index = inventory.findIndex((i) => i.id === req.params.id);
  if (index === -1) {
    return res.status(404).json({ error: 'Не знайдено' });
  }

  const [removed] = inventory.splice(index, 1);

  if (removed.photoFilename) {
    const photoPath = path.join(PHOTOS_DIR, removed.photoFilename);
    fs.promises.unlink(photoPath).catch(() => {});
  }

  saveInventory(inventory);

  res.status(200).json({ message: 'Успішно видалено' });
});

app.all('/inventory/:id/photo', methodGuard(['GET', 'PUT']));

app.get('/inventory/:id/photo', (req, res) => {
  const item = inventory.find((i) => i.id === req.params.id);
  if (!item || !item.photoFilename) {
    return res.status(404).send('Не знайдено');
  }

  const photoPath = path.join(PHOTOS_DIR, item.photoFilename);
  if (!fs.existsSync(photoPath)) {
    return res.status(404).send('Не знайдено');
  }

  res.status(200);
  res.setHeader('Content-Type', 'image/jpeg');
  res.sendFile(photoPath);
});
app.put('/inventory/:id/photo', upload.single('photo'), (req, res) => {
  const item = inventory.find((i) => i.id === req.params.id);
  if (!item) {
    return res.status(404).json({ error: 'Не знайдено' });
  }

  if (!req.file) {
    return res.status(400).json({ error: "Поле 'photo' є обов'язковим" });
  }

  if (item.photoFilename) {
    const oldPath = path.join(PHOTOS_DIR, item.photoFilename);
    fs.promises.unlink(oldPath).catch(() => {});
  }

  item.photoFilename = req.file.filename;
  saveInventory(inventory);

  const photoUrl = `${req.protocol}://${req.get('host')}/inventory/${item.id}/photo`;

  res.status(200).json({
    id: item.id,
    photo_url: photoUrl,
    message: 'Фото успішно оновлено'
  });
});
app.all('/RegisterForm.html', methodGuard(['GET']));
app.get('/RegisterForm.html', (req, res) => {
  const filePath = path.join(__dirname, 'RegisterForm.html');
  res.status(200);
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.sendFile(filePath);
});
app.all('/SearchForm.html', methodGuard(['GET']));
app.get('/SearchForm.html', (req, res) => {
  const filePath = path.join(__dirname, 'SearchForm.html');
  res.status(200);
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.sendFile(filePath);
});
app.all('/search', methodGuard(['POST']));
app.post('/search', (req, res) => {
  const { id, has_photo } = req.body;

  const item = inventory.find((i) => i.id === id);
  if (!item) {
    return res.status(404).json({ error: 'Не знайдено' });
  }

  const photoUrl = item.photoFilename
    ? `${req.protocol}://${req.get('host')}/inventory/${item.id}/photo`
    : null;

  let description = item.description;

  if (has_photo && photoUrl) {
    description = `${description}\nФото: ${photoUrl}`;
    item.description = description;
    saveInventory(inventory);
  }

  res.status(200).json({
    id: item.id,
    inventory_name: item.inventory_name,
    description,
    photo_url: photoUrl
  });
});

app.use((req, res) => {
  res.status(404).send('Не знайдено');
});

const server = http.createServer(app);

server.listen(PORT, HOST, () => {
  console.log(`Сервер запущено за адресою: http://${HOST}:${PORT}/`);
  console.log(`Каталог кешу: ${CACHE_DIR}`);
});