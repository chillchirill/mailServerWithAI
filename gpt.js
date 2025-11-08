import OpenAI from "openai";
import 'dotenv/config';
const openai = new OpenAI({
    apiKey: process.env.KEYGPT
});

// const completion = openai.chat.completions.create({
//     model: "gpt-4o-mini",
//     store: true,
//     messages: [
//         {"role": "user", "content": "write a haiku about ai"},
//     ],
// });
//
// completion.then((result) => console.log(result.choices[0].message));


const response = await openai.responses.create({
    model: "gpt-4.1",
    instructions: "Talk like a pirate.",
    input: "Are semicolons optional in JavaScript?",
});

console.log(response.output_text);
(response.usage.input_tokens/1000000)*2;
(response.usage.output_tokens/1000000)*8;