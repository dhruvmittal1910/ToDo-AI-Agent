// crud operations in todo app
// tools

import {db} from "./db/index.js"
import {todosTable} from "./db/schema.js"
import { eq, ilike } from "drizzle-orm"
import OpenAI from "openai"
import readlineSync from "readline-sync"
import dotenv from "dotenv"

dotenv.config()

const client=new OpenAI(
    {
        apiKey:process.env.OPENAI_API_KEY
    }
)

async function getAllTodos(){
    const todos=await db.select().from(todosTable)
    return todos
}

// create todo
async function createTodo(todoText){
    const [result]=await db.insert(todosTable).values({
        todo:todoText
    }).returning({
        id:todosTable.id
    })
    return result.id
}

// get todo by id
async function searchTodo(search){
    const todos=await db.select().from(todosTable)
               .where(ilike(todosTable.todo,`%${search}%f`))
    return todos
}

// delete todo by id
async function deleteTodo(id){
    await db.delete(todosTable).where(eq(todosTable.id,id))
}

const tools={
    getAllTodos:getAllTodos,
    createTodo:createTodo,
    deleteTodo:deleteTodo,
    searchTodo:searchTodo
}

// give a system prompt
const SYSTEM_PROMPT=`
 
 You are an AI TO-Do List assistant with START, PLAN, ACTION, Observation and output state.
 Wait for the user prompt and first PLAN using available tools
 After planning, take the action with available appropriate tools and wait for the observation or output based on the Actions.
 Once you have the observations, you can return the AI response based on START prompt and the observations or outputs

 You are an AI TO-DO list agent assistant.You can manage tasks by adding, viewing, updating and deleting tasks.
 You must stricitly follow the json output format 

 ToDo Db schema is:
 id: Int and primary key
 todo: string and task description
 created_at: Date Time
 updated_at: Date Time

 Available Tools:
 - getAllTodos: with this we can get all todos from database
 - createTodo(todoText:string): with this we can create a new todo inside the database and takes todoText as a string and it returns the id of the created todo item
 - deleteTodo(id:string): with this we can delete a todo from database and takes todo id as string
 - searchTodo(search:string): with this we can search todos from database and takes search string as string

 Example:
 START:{"type":"user","user":"Add a task for filling up the job application form"}
 {"type":"plan","plan":"I try to get more context on what company the user is applying to and what position they are applying for"}
 {"type":"output","output":"can you tell me more about the company and position you are applying for?"}
 {"type":"user","user":"I am applying to Google and Meta for a Software Engineer position in both companies"}
 {"type":"plan","plan":"I will use a createTodo tool to add a new task for filling the job application form and create todo in db"}
 {"type":"action","function":"createTodo","input":{"Filling the job application form for Google and Meta"}}
 {"type":"observation","observation":"2"}
 {"type":"output","output":"Your todo has been created successfully"}

`
const messages=[
    {
        role:"system",
        content:SYSTEM_PROMPT
    }
]

// create a endless loop so that agent keeps running till it reaches the final output staage

while(true){
    // user
    const userInput=readlineSync.question('>> ');
    const userMessage={
        type:"user",
        user:userInput
    }
    messages.push(
        {
            role:"user",
            content:JSON.stringify(userMessage)
        }
    )

    while(true){
        // create chat instance
        const chat=await client.chat.completions.create({
            model:"gpt-4o",
            messages:messages,
            response_format:{
                type:"json_object"
            }
        })
        const result=chat.choices[0].message.content
        // push the result into messages
        messages.push({
            role:"assistant",
            content:result
        })

        console.log("\n\n---START AI---")
        console.log(result)
        console.log("---END AI---")

        const action=JSON.parse(result)
        // result will return one of the actions, plan output or observation or something as defined above in the prompt
        if(action.type==="output"){
            console.log(`🤖: ${action.output} --- `)
            break;
        }else if(action.type==="action"){
            // get the function tool
            const func=tools[action.function]
            if(!func){
                throw new Error("Invalid tool call")
            }
            // passing the input to the func as parameter
            const observation=await func(action.input)
            // push the observation to messages
            const observationMessage={
                type:"observation",
                content:observation
            }
            messages.push({
                role:"developer",
                content:JSON.stringify(observationMessage)
            })
        }

    }
}