//telegram
import 'dotenv/config';
import TelegramBot from 'node-telegram-bot-api';
const TOKEN = process.env.TOKEN;
const bot = new TelegramBot(TOKEN, { polling: true });
bot.sendMessage(process.env.OWNER_CHATID, 'Сервер запустився!!!');
//розгорнення dynamoDB
import { DynamoDBClient, ScanCommand, PutItemCommand } from "@aws-sdk/client-dynamodb";
import {DynamoDBDocumentClient, PutCommand, UpdateCommand} from "@aws-sdk/lib-dynamodb";
const client = new DynamoDBClient({
    region: process.env.AWS_REGION,
    credentials: {
        accessKeyId: process.env.AWS_ACCESS_KEY,
        secretAccessKey: process.env.AWS_SECRET_KEY,
    },
});
const docClient = DynamoDBDocumentClient.from(client);
//@description нічого не змінювати методами Map лише set і setItem
class MapDB extends Map{
    constructor() {
        super();
        this.chatids = new Map();
    }
    async init(){
        const command = new ScanCommand({ TableName: process.env.TABLE_NAME });
        const response = await client.send(command);

        for (const item of response.Items) {
            this.set(Number(item.chatid.N), {
                login: item.login.S,
                money: Number(item.money.N),
                typegpt: item.typegpt.S,
                textgpt: item.textgpt.S,
                active: item.active.BOOL
            });
            this.chatids.set(item.login.S, Number(item.chatid.N));
        }
        console.log(response.Items);
        console.log('tut')
    }
    setDB(chatid, objValue) {
        if(this.has(chatid)){
            this.chatids.delete(this.get(chatid).login);
        }
        this.set(chatid, objValue);
        this.chatids.set(objValue.login, chatid);
        const params = {
            TableName: process.env.TABLE_NAME,
            Item: {
                chatid, // рядок
                login: objValue.login,
                money: objValue.money,
                typegpt: objValue.typegpt,
                textgpt: objValue.textgpt,
                active: objValue.active
            }
        };
        docClient.send(new PutCommand(params)).catch(err => console.error("Помилка при вставці запису:", err))
    }
    setItemDB(key, keyOfObjectValue, value){
        const command = new UpdateCommand({
            TableName: process.env.TABLE_NAME,
            Key: { chatid: key },
            UpdateExpression: `set ${keyOfObjectValue} = :val`,
            ExpressionAttributeValues: {
                ":val": value
            }
        });
        if(keyOfObjectValue === "login") {
            this.chatids.delete(this.get(key).login);
            this.chatids.set(value, key);
        }
        this.get(key)[keyOfObjectValue] = value;

        docClient.send(command).catch(err => console.error(`Помилка коригування запису:`, err));
    }
}
let logins = new MapDB();
await logins.init();

/*!!!
* Підв'язти бд
* реалізувати сканер і сет
* додати ще один Map бажано всередині MapDB
* видалити посилання все що починається з <http і до кінця>
*
* зробити автоматичне надсилання
*
* прослойка gpt
* stripe в боті
* інформаційна html сторінка
* TLS і автоматичні запуски сервера з повідомленням в тг
* */


/**
 * Зберігає інформацію про користувачів за їх логіном.
 *
 * Ключем Map є chatID користувача (string).
 * Значення — об'єкт з такими полями:
 * - login: логін користувача
 * - money: баланс
 * - typegpt: тип GPT-моделі (наприклад, 'gpt-3.5')
 * - textgpt: повідомлення до gpt
 * - active: статус активності користувача
 *
 * @type {Map<string, {
 *   login: string,
 *   money: number,
 *   typegpt: string,
 *   textgpt: string,
 *   active: boolean
 * }>}
 */
// let logins = new Map();
// let chatids = new Map();

bot.setMyCommands([
    { command: '/start', description: 'Почати роботу з ботом' },
    { command: '/register', description: 'Зареєструвати новий логін почати роботу' },
    { command: '/stop', description: 'Зупинити бот' },
    { command: '/gpt', description: 'Повідомлення обробки до ChatGPT' },
    { command: '/choosegpt', description: 'Вибрати метод обробки емейлів' }
]);

function generateLogin(length){
    let str = "";
    for(let i = 0; i < length; i++){
        str+=String.fromCharCode(97 + Math.floor(Math.random() * 26));
    }
    if(logins.has(str)){
        return generateLogin(length);
    } else {
        return str;
    }
}
bot.onText(/\/start/, (msg) => {
    if(logins.has(msg.chat.id)){
        // logins.get(msg.chat.id).active = true;
        logins.setItemDB(msg.chat.id, "active", true);
    }
    return bot.sendMessage(msg.chat.id, 'Ласкаво просимо до mailai боту\nПерш за все рекомендую прочитати кроки на https://mailai.click\n1.Зареєструйте новий емейл викликавши команду /register\n2. Зробити перенаправлення(дублювання) листів на email');
});

bot.onText(/\/register/, (msg) => {
    if(logins.has(msg.chat.id)){
        const options = {
            reply_markup: {
                inline_keyboard: [
                    [{ text: 'Повторно зареєструватись', callback_data: 'confirm_register' }]
                ]
            }
        };
        return bot.sendMessage(msg.chat.id, `повторно зареєструватись?`, options);
    }
    const login = generateLogin(12);
    logins.setDB(msg.chat.id, {
        login: login,
        money: logins.get(msg.chat.id).money,
        typegpt: "",
        textgpt: logins.get(msg.chat.id).textgpt,
        active: true
    });
    return bot.sendMessage(msg.chat.id, `Ваш логін: ${login}\nEmail на який необхідно зробити перенаправлення (дублювання) листів: ${login}@mailai.click`);
});

bot.onText(/\/stop/, (msg) => {
    if(logins.has(msg.chat.id)){
        // logins.get(msg.chat.id).active = false;
        logins.setItemDB(msg.chat.id, "active", false);
    }
    return bot.sendMessage(msg.chat.id, 'Дії зупинені. Введіть /start для поновлення.\nЗ вас не буде стягуватись нічого і не буде нічого приходити\nТермін дії акаунту поки що безкінечний');
});
const gptCommand = new Set(); // chatId
bot.onText(/\/gpt/, (msg) => {
    if(!logins.has(msg.chat.id)){
        return bot.sendMessage(msg.chat.id, 'Ви не зареєструвались.\nВведіть /register.');
    }
    gptCommand.add(msg.chat.id);
    return  bot.sendMessage(msg.chat.id, 'Введіть текст який буде інструкцією для chatGPT');
    // bot.sendMessage(chatId, ``);
});
bot.onText(/\/choosegpt/, (msg) => {
    const chatId = msg.chat.id;

    // варіанти кнопок
    const options = {
        reply_markup: {
            inline_keyboard: [
                [
                    { text: 'Без чату GPT', callback_data: 'option_1' },
                    { text: 'gpt-4.1', callback_data: 'option_2' }
                ]
            ]
        }
    };

    bot.sendMessage(chatId, 'Пам\'ятайте на пошту @mailai.click, при налаштуванні пересилки, приходить лист з підтвердженям. Лише після цих дій підключайте GPT\n Оберіть один із варіантів:', options);
});
bot.on('message', (msg) => {
    console.log(logins)
    // Пропустити команди
    if (msg.text.startsWith('/')){
        gptCommand.delete(msg.chat.id);
        return;
    }

    if (gptCommand.has(msg.chat.id)) {
        // logins.get(msg.chat.id).text = msg.text;
        logins.setItemDB(msg.chat.id, "textgpt", String(msg.text));
        // Скидаємо стан
        gptCommand.delete(msg.chat.id);

        return bot.sendMessage(msg.chat.id, '✅ Текст збережено!\nТепер кожен лист буде опрацьовуватись з цим текстом для gpt');
    }

});

bot.on('callback_query', (callbackQuery) => {
    const msg = callbackQuery.message;
    const chatId = msg.chat.id;
    const data = callbackQuery.data;

    if (data === 'confirm_register') {
        if (logins.has(chatId)) {

            bot.answerCallbackQuery(callbackQuery.id, {text: 'Реєстрацію підтверджено!'});
            const login = generateLogin(12);
            logins.setDB(msg.chat.id, {
                login: login,
                money: 0,
                typegpt: "",
                textgpt: "",
                active: true
            });
            return bot.sendMessage(msg.chat.id, `Ваш логін: ${login}\nEmail на який необхідно зробити перенаправлення (дублювання) листів: ${login}@mailai.click`);
        }
    }
    if(data === 'option_1'){
        if (logins.has(chatId)) {
            logins.setItemDB(chatId, "typegpt", "");
            return bot.sendMessage(chatId, `Тепер ви отримуватиме листи такі як вони є`);
        }
    }
    if(data === 'option_2'){
        if (logins.has(chatId)) {
            logins.setItemDB(chatId, "typegpt", "gpt-4.1");
            return bot.sendMessage(chatId, `Кожен лист буде опрацьовуватись чатом gpt-4.1`);
        }
    }
});







//SMTP server
import { SMTPServer } from 'smtp-server';
import { simpleParser } from 'mailparser';
import OpenAI from "openai";
// get TLS/SSL
// const options = {
//     key: fs.readFileSync('/etc/letsencrypt/live/mail.mailai.click/privkey.pem'),
//     cert: fs.readFileSync('/etc/letsencrypt/live/mail.mailai.click/fullchain.pem')
// };

//видаляє посилання в строці
function cleanString(input) {
    return input.replace(/<http[^>]*>/g, '');
}

//ChatGPT
const openai = new OpenAI({
    apiKey: process.env.KEYGPT
});
async function handleParsedEmail(parsed, session, callback) {
    const address = session.envelope.rcptTo[0].address.replace(/@.*/, '');
    if(logins.chatids.has(address)) {
        const chatId = logins.chatids.get(address);
        if(logins.get(chatId).active && logins.get(chatId).money >= -0.05){
            const readyText = cleanString(`From: ${parsed.from?.text}\n\nSubject: ${parsed.subject}\n\n${parsed.text}`);
            let fee = 0.001;
            switch (logins.get(chatId).typegpt) {
                case '':
                    bot.sendMessage(chatId, readyText);
                    break;
                case 'gpt-4.1':
                    const response = await openai.responses.create({
                        model: "gpt-4.1",
                        instructions: logins.get(chatId).textgpt,
                        input: readyText,
                    });
                    bot.sendMessage(chatId, response.output_text);
                    // console.log(response.output_text);
                    //stripik нужна даделать вашалах
                    // (response.usage.input_tokens/1000000)*2;
                    // (response.usage.output_tokens/1000000)*8;
                    fee+=(response.usage.input_tokens/1000000)*2+(response.usage.output_tokens/1000000)*8;
                    break;
                default:
                    console.log('\n\nProblem with typegpt\n\n')
            }
            logins.setItemDB(chatId, "money", logins.get(chatId).money-fee);
            console.log(readyText);
        } else if(logins.get(chatId).active){
            bot.sendMessage(chatId, 'Пробний період закінчився.\nПоповніть рахунок будь ласка');
        }
    }
    console.log("\n\n\n"+address+"\n\n\n");
    // console.log(JSON.stringify(session.envelope.rcptTo[0].address, null, 2));
    // console.log(readyText);
    callback();
}
// creating SMTP server
const server = new SMTPServer({
    secure: false,
    // key: options.key,
    // cert: options.cert,
    authOptional: true,
    onData(stream, session, callback) {

        simpleParser(stream)
            .then(parsed => {
                // console.log(JSON.stringify(parsed.to, null, 2));
                handleParsedEmail(parsed, session, callback).catch(err => console.log("BAD Main part got error: ", err));
            })
            .catch(err => {
                console.error('error processing letter VERY BAD:', err);
                callback(err);
            });
    }
});

// start (SMTP) 2525
server.listen(2525, () => {
    console.log('SMTP server on port 25 without TLS');
});



//пофыксити register бо при команді /choosegpt
