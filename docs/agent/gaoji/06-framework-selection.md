---
title: 框架选型·源码级
sidebar_position: 6
---

# 框架选型·源码级：拆开看它们怎么实现的

:::tip 先看结论
框架的差异，读文档看不出来，**读源码才看得出来**——
同样是「多智能体」，有的靠图调度，有的靠角色对话，有的靠工具回环。机制不同，能做的事就不同。
:::

## 这篇解决什么问题

资料篇给了清单（有哪些），进阶篇做了动手对比（用起来什么感觉）。
这篇是**源码级**：拆开看它们的架构机制，并回答「我这个场景该选谁」。

三个框架、三个版本，本文的每条机制断言都标了出处：

| 范式 | 框架 | 版本 |
|---|---|---|
| 图编排 / 状态机 | LangGraph | `1.2.18` |
| 角色多智能体 | CrewAI | `1.15.32` |
| 轻量运行时 | OpenAI Agents SDK | `0.20.0` |

文中的坐标形如 `langgraph/channels/last_value.py:61`，**路径是这三个包解压后的源码目录之内的相对路径**（也就是 `…/site-packages/` 底下），行号是写作时真实读到的。要自己核对，把三个包装进一个虚拟环境，然后按路径翻即可。

## 一、选型问卷：先问五个问题

**先问自己这五个问题，再看框架。** 顺序不能反——先看框架再看需求，你会被 star 数和 demo 带走。

**① 流程是固定的，还是动态的？**

固定 = 第一步、第二步、第三步写死在代码里，最多允许某步失败重试。
动态 = 下一步走哪里得运行时才知道。

这一条直接决定你要不要图。CrewAI 的顺序执行就是一个**写死的 for 循环**，而且顺序是默认行为：

```text
crewai/crew.py:256
    process: Process = Field(default=Process.sequential)
crewai/crew.py:1526
        return self._execute_tasks(self.tasks)
crewai/crew.py:1601
        for task_index, task in enumerate(tasks):
```

读法：`process` 不传就是 `sequential`（第 256 行）；顺序模式的入口 `_run_sequential_process` 直接调 `_execute_tasks`（第 1526 行）；里面就是一个照着 `tasks` 列表走的 for 循环（第 1601 行）。**任务列表是什么顺序，就跑什么顺序。**

LangGraph 里，下一步走哪由**边**决定，可以是条件边——这是它的核心卖点。

**② 需不需要断点续跑？**

任务跑一半崩了，重跑是从头来还是从断点接。三个框架**都有**这个能力，但形态差别很大：

| 框架 | 断点续跑的载体 | 出处 |
|---|---|---|
| LangGraph | Channel 值 + 版本号，由 checkpointer 落盘 | `langgraph/checkpoint/memory/__init__.py:34`（`class InMemorySaver`） |
| CrewAI | 事件触发的检查点文件，默认落在 `./.checkpoints` | `crewai/state/checkpoint_config.py:168`（`default="./.checkpoints"`） |
| OpenAI Agents SDK | 会话历史（`Session`）+ 可序列化的 `RunState` | `agents/memory/session.py:16`（`class Session(Protocol)`） |

**注意 LangGraph 的那个不同**：它存的是**每个通道的值**，不是「跑到第几步」。所以恢复出来的是一份完整状态，而不是一个游标。

**③ 要不要人工审批节点？**

要在「模型想调一个危险工具」的时候拦下来等人点头。

- LangGraph：`interrupt` 是图的一等公民，配 checkpointer 用。
- Agents SDK：审批是循环里的一个显式出口。`ProcessedResponse.has_interruptions()` 就是为它准备的：

```text
agents/run_internal/run_steps.py:150
    def has_interruptions(self) -> bool:
agents/run_internal/run_steps.py:151
        """Check if there are tool calls awaiting approval."""
```

- CrewAI：它有人工介入，但**形态不一样**——是任务级的「人看最终答案、不满意就打回重跑」，不是一个可以停下来、以后再接上的中断：

```text
crewai/task.py:242
    human_input: bool | None = Field(
crewai/task.py:243
        description="Whether the task should have a human review the final answer of the agent",
crewai/core/providers/human_input.py:256
        while context.ask_for_human_input:
```

第 256 行是一个**阻塞的 while 循环**：把答案打出来、等人敲反馈；反馈非空，就把反馈拼回消息里重跑一遍 agent 循环。它有两个硬限制：**要一个人守在终端前面**，而且**停不到「某个工具调用之前」**——它卡的是任务的最终答案，不是执行过程。

**这一条是很多团队的隐藏成本**：demo 阶段没人提审批，上线前合规一来，才发现选中的框架只有任务级的人工点评，**工具级的中断得自己造**。

**④ 团队技术栈是什么？**

Python 是三个框架的主场（本文三个都在 Python 里跑过）。如果你的主力是 TS 或 Java，**这一条本文未查证**——没有逐仓库核对各家的语言绑定。按印象选之前，先去官方文档确认一句。

**这一条写在这里，是为了让你别跳过它**：其他四条问题都有变通办法，技术栈不匹配没有——团队不会为了一个框架换语言。

**⑤ 会不会被锁定？**

问一句「如果半年后要换掉它，代价是什么」。**依赖数量是这个问题的一个量化代理指标**（第六节有实测数字）：拉进来 137 个包的框架，换掉它等于换掉一条供应链。

## 二、拆解五维

选定候选之后，按这五个维度拆。**前三个维度看代码，后两个维度看数字和接口。**

| 维度 | 看什么 | 怎么量 |
|---|---|---|
| 执行模型 | 图调度 / 角色对话 / 工具回环 | 读主循环或调度器，找「下一步是谁决定的」 |
| 状态管理 | 状态存哪、能不能持久化、能不能恢复 | 找状态容器的定义与写入点 |
| 扩展方式 | 加一个能力要动多少代码 | 数一次「加一个工具」碰了几个文件 |
| 依赖与体积 | 拉进来多少依赖 | `du -sh` + `pip list \| wc -l`，见第六节 |
| 可观测性 | 中间状态能不能看到 | 找流式/事件/span 三个层的公开接口 |

**最关键的是第一维。** 执行模型决定了另外四维的形状：状态管理的复杂度来自执行模型（图要能在任意节点停下，所以状态必须可序列化），扩展方式也来自执行模型（图靠加节点扩展，角色靠加角色扩展）。

## 三、图编排类（以 LangGraph 为例）

### 核心抽象：状态 + 节点 + 边

- **状态**：一张有类型的表（TypedDict / Pydantic），每个键是一个字段。
- **节点**：一个函数，收状态、返回「要写进状态的增量」。
- **边**：谁跑完之后跑谁；可以是条件边（运行时算）。

**关键在「增量」这两个字**——节点返回的**不是新状态，是补丁**。补丁怎么并进状态，由框架决定。这就是下一小节要拆的东西。

### 状态怎么在节点间流转

LangGraph 内部**没有一张状态表**。它给**每一个键**单独建一个对象，叫「通道」（Channel）。建通道的地方在：

```text
langgraph/graph/state.py:1825
    type_hints = get_type_hints(schema, include_extras=True)
```

它读你的类型注解（`include_extras=True` 是关键——不带这个参数，`Annotated` 里的 reducer 会被丢掉），然后逐键建通道。

### 源码看点：状态更新是覆盖还是合并

**答案分三种情况，必须先分清：**

1. **普通键 + 两个节点先后写同一个键 → 覆盖**，先写的那次丢了。
2. **键上挂了 reducer（`Annotated[int, operator.add]`）→ 合并**，按 reducer 算。
3. **同一个超步里两个节点并行写同一个普通键 → 不是覆盖也不是合并，直接报错。**

前两种的分岔点在通道的选择上，就在这几行：

```text
langgraph/graph/state.py:1864
    elif channel := _is_field_channel(annotation):
langgraph/graph/state.py:1867
    elif channel := _is_field_binop(annotation):
```

注解里带的「东西」能被认成通道（第 1864 行），就按通道建；能被认成二元算子（第 1867 行），就建成累加通道。两条都不命中，落到这样一个兜底：

```text
langgraph/graph/state.py:1871
    fallback: LastValue = LastValue(annotation)
```

**`LastValue` 这个类名就是答案：它只存最后一个值。** 它的 `update()` 长这样：

```text
langgraph/channels/last_value.py:59
        if len(values) != 1:
langgraph/channels/last_value.py:61
                message=f"At key '{self.key}': Can receive only one value per step. Use an Annotated key to handle multiple values.",
langgraph/channels/last_value.py:66
        self.value = values[-1]
```

看第 66 行：**`values[-1]`，直接取最后一个赋上去。这就是「覆盖」的实现**——它压根没有把新旧值放在一起算的动作。

而挂了 reducer 的键建出来的是另一个类，它的 `update()` 有一行不一样：

```text
langgraph/channels/binop.py:147
                self.value = self.operator(self.value, value)
```

**`self.operator(self.value, value)`——把旧值和新值喂给 reducer 算一次。这就是「合并」的实现。**

那第 59 行的报错什么时候触发？看调用点。写回状态的动作集中在 `apply_writes` 里，它先把**同一个超步内所有节点写同一个键的值收成一个列表**：

```text
langgraph/pregel/_algo.py:308
                pending_writes_by_channel[chan].append(val)
```

然后**对每个通道只调一次 `update`**：

```text
langgraph/pregel/_algo.py:318
            if channels[chan].update(vals) and next_version is not None:
```

于是：一个超步里只有一个节点写这个键 → 列表长度 1 → 走第 66 行覆盖；一个超步里两个并行节点都写了 → 列表长度 2 → 撞上第 59 行，抛 `InvalidUpdateError`。

**这个「报错」是设计，不是缺陷。** 两个并行分支同时改同一个普通键，框架无法替你判断该留谁——报错比猜一个安全。报错信息（第 61 行）甚至直接告诉你怎么办：**`Use an Annotated key to handle multiple values.`**

**实测。** 三种情况跑一遍：

```python
"""同一个状态键被两个节点各写一次：是覆盖还是累加？"""

import operator
from typing import Annotated, TypedDict

from langgraph.graph import END, START, StateGraph


class Plain(TypedDict):
    a: int


class Reduced(TypedDict):
    a: Annotated[int, operator.add]


def writer(value):
    def node(state):
        return {"a": value}

    return node


def build(schema, v1, v2, parallel):
    g = StateGraph(schema)
    g.add_node("n1", writer(v1))
    g.add_node("n2", writer(v2))
    g.add_edge(START, "n1")
    g.add_edge("n2", END)
    if parallel:
        g.add_edge(START, "n2")
        g.add_edge("n1", END)
    else:
        g.add_edge("n1", "n2")
    return g.compile()


print("串行 + 普通键     :", build(Plain, 1, 2, False).invoke({"a": 0}))
print("串行 + Annotated  :", build(Reduced, 1, 2, False).invoke({"a": 0}))
try:
    build(Plain, 1, 2, True).invoke({"a": 0})
except Exception as exc:  # noqa: BLE001 - 这里就是要看它抛什么
    print("并行 + 普通键     :", type(exc).__name__)
    print("                   ", exc)
```

真实输出：

```text
串行 + 普通键     : {'a': 2}
串行 + Annotated  : {'a': 3}
并行 + 普通键     : InvalidUpdateError
                    At key 'a': Can receive only one value per step. Use an Annotated key to handle multiple values.
```

`{'a': 2}` 就是覆盖的现场——**n1 写的 1 不见了**。`{'a': 3}` 是 `1 + 2`。

**这条对写代码的意义**：在 LangGraph 里给状态加字段，你必须顺手回答「这个字段被两次写入时怎么办」。答「要合并」就得挂 reducer；答「只能有一个值」就什么都别挂，让它在冲突时报错。**忘了回答，默认答案就是静默覆盖**——`messages` 这种对话历史一旦被覆盖，等于把上下文丢了。

### 持久化与断点续跑

LangGraph 的持久化不是「存整个状态快照」这么简单，它存**每个通道各自的值和版本**。`apply_writes` 里每更新一个通道就写一次版本号：

```text
langgraph/pregel/_algo.py:319
                checkpoint["channel_versions"][chan] = next_version
```

配一个 checkpointer（比如 `InMemorySaver`）之后，每个超步结束就有一份可恢复的状态。这就是问卷第 ② 题的底气来源。

### 适合与不适合

- **适合**：流程有明确分支/回退/并行、需要断点续跑、需要人工审批节点、状态要可观测。
- **不适合**：就是「模型 + 几个工具 + 循环」。这时候图是多余的抽象——你要建节点、连边、写条件函数，才能表达一个本来 20 行的 for 循环。

## 四、角色多智能体类（以 CrewAI 为例）

### 核心抽象：Agent + Task + Crew

- **Agent**：一个角色，有 `role` / `goal` / `backstory`，挂工具。
- **Task**：一件要做的事，指定谁来干、期望产出是什么。
- **Crew**：把 Agent 和 Task 装在一起，决定执行方式（顺序 / 层级）。

**这套抽象的好处是业务语言**：`role`、`expected_output` 这些词，非技术同事也能读懂。

### 角色之间怎么协作

顺序模式下，就是一个 for 循环挨个跑，每个任务拿到一份 `context` 字符串：

```text
crewai/crew.py:1414
                context = self._get_context(task, task_outputs)
```

### 源码看点：结果怎么在角色间传递

**答案：拼成一个字符串，塞进下一个任务的提示词。** 没有结构化字段传递，没有消息对象，没有共享内存。

`_get_context` 的实现只有几行：

```text
crewai/crew.py:1887
    def _get_context(task: Task, task_outputs: list[TaskOutput]) -> str:
crewai/crew.py:1888
        if not task.context:
crewai/crew.py:1889
            return ""
crewai/crew.py:1892
            aggregate_raw_outputs_from_task_outputs(task_outputs)
crewai/crew.py:1893
            if task.context is NOT_SPECIFIED
crewai/crew.py:1894
            else aggregate_raw_outputs_from_tasks(task.context)
```

读法：**这个任务如果写了 `context=[某几个任务]`，就只拼那几个任务的输出；没写（`NOT_SPECIFIED`），就拼「到目前为止所有已完成任务的输出」。**

而 `aggregate_raw_outputs_from_task_outputs` 更短：

```text
crewai/utilities/formatter.py:13
DIVIDERS: Final[str] = "\n\n----------\n\n"
crewai/utilities/formatter.py:26
    return DIVIDERS.join(output.raw for output in task_outputs)
```

**整个「协作」就是这一行：把各任务输出的 `.raw` 用一串横线拼起来。** 中间没有任何解析、没有 schema、没有校验。

**实测。** 直接调这个函数（`_get_context` 内部调的就是它）：

```python
"""验证：CrewAI 里上一个任务的结果，是以什么形式传给下一个任务的。

直接调用 crewai.utilities.formatter 里那两个函数——
它们就是 crew.py:1887 的 _get_context 真正调用的实现。
"""

from crewai.tasks.task_output import TaskOutput
from crewai.utilities.formatter import (
    DIVIDERS,
    aggregate_raw_outputs_from_task_outputs,
)

outputs = [
    TaskOutput(description="调研", agent="研究员", raw="研究结论：A 方案可行"),
    TaskOutput(description="写稿", agent="写手", raw="初稿：按 A 方案推进"),
]

print("分隔符 DIVIDERS =", repr(DIVIDERS))
print("传给下一个任务的 context =")
print(repr(aggregate_raw_outputs_from_task_outputs(outputs)))
print("两个结果在 context 里都是纯字符串，没有结构化的字段传递。")
```

真实输出：

```text
分隔符 DIVIDERS = '\n\n----------\n\n'
传给下一个任务的 context =
'研究结论：A 方案可行\n\n----------\n\n初稿：按 A 方案推进'
两个结果在 context 里都是纯字符串，没有结构化的字段传递。
```

**这就是全貌**——上一个角色的产出，以一个字符串的身份出现在下一个角色的提示词里。

**这条决定了它的能力边界**（也决定了它的坑）：

- **改不动中间结果**。想让研究员只交结构化字段，得自己写 Pydantic 输出 + 自己拼 context。
- **上下文会线性膨胀**。任务越多，后面任务拿到的 context 越长（默认拼全部已完成任务的输出），token 一路涨。
- **它是「提示词工程」而不是「数据流」**。好处是简单、任何模型都能用；代价是链路一长，前面某一步的输出格式飘了，后面全靠模型自己扛。

**但这不一定是缺点。** 如果你的协作本来就是「人话对答」（研究员写一段、写手改一段、审核提意见），字符串恰恰是最自然的载体——强行套 schema 反而失真。

### 适合与不适合

- **适合**：角色分工是核心（分析师/写手/审核）、流程是线性的、产出本来就是自然语言、想快速上手。
- **不适合**：需要精确的数据流（角色间传结构化对象）、需要复杂的条件分支与回退、任务数量很大（context 膨胀）。

## 五、轻量运行时类（以官方 SDK 为例）

### 核心抽象：循环 + 工具 + 交接

OpenAI Agents SDK 的抽象最少：一个 `Agent`、若干 `@function_tool`、一个 `Runner`。它**不给你状态容器，也不给你图**——它就是一个替你写好的循环。

**交接（handoff）**是它比手写循环多出来的东西：把「换一个 agent 接着干」表达成一次工具调用。

### 源码看点：主循环的退出条件

**答案：两个出口。** 找循环本体：

```text
agents/run.py:897
                while True:
```

一个没有条件的 `while True`，出口只能在循环体里。第一个出口是**正常的收敛**——本轮模型回复里没有需要本地执行的东西了：

```text
agents/run_internal/turn_resolution.py:958
    if not processed_response.has_tools_or_approvals_to_run():
```

`has_tools_or_approvals_to_run()` 的判据是「有没有待办的活」：

```text
agents/run_internal/run_steps.py:133
    def has_tools_or_approvals_to_run(self) -> bool:
```

紧接着走到最终输出：

```text
agents/run_internal/turn_resolution.py:386
        next_step=NextStepFinalOutput(final_output),
```

第二个出口是**上限**。每轮开头先自增再比：

```text
agents/run.py:1255
                    if max_turns is not None and current_turn > max_turns:
agents/run.py:1263
                        max_turns_error = MaxTurnsExceeded(f"Max turns ({max_turns}) exceeded")
```

而 `max_turns` 有个默认值：

```text
agents/run_config.py:43
DEFAULT_MAX_TURNS = 10
```

**`DEFAULT_MAX_TURNS = 10` 是个容易被忽略的数字化决策。** 你不传 `max_turns`，它就跑最多 10 轮。10 轮对「查三次数据然后总结」够用；对一个需要几十步的活，它会中途抛异常——而且抛的是 `MaxTurnsExceeded`，不是给你一个截断的结果。**这一点比静默截断好**：错误浮在表面。

**实测。** 用一个不联网的假模型按脚本回答，看它什么时候停：

```python
"""主循环什么时候停？用一个不联网的假模型按脚本回答。"""

from openai.types.responses import (
    ResponseFunctionToolCall,
    ResponseOutputMessage,
    ResponseOutputText,
)

from agents import Agent, RunConfig, Runner, function_tool
from agents.items import ModelResponse
from agents.models.interface import Model
from agents.usage import Usage


@function_tool
def ping() -> str:
    """返回 pong。"""
    return "pong"


class ScriptedModel(Model):
    """script 里每项代表一轮：'tool' 给工具调用，'message' 给纯文本。"""

    def __init__(self, script):
        self.script = list(script)
        self.calls = 0

    async def get_response(
        self,
        system_instructions,
        input,
        model_settings,
        tools,
        output_schema,
        handoffs,
        tracing,
        *,
        previous_response_id=None,
        conversation_id=None,
        prompt=None,
    ):
        self.calls += 1
        kind = self.script[min(self.calls - 1, len(self.script) - 1)]
        if kind == "tool":
            item = ResponseFunctionToolCall(
                id="fc_1",
                call_id="call_" + str(self.calls),
                name="ping",
                arguments="{}",
                type="function_call",
            )
        else:
            item = ResponseOutputMessage(
                id="msg_1",
                type="message",
                role="assistant",
                status="completed",
                content=[ResponseOutputText(type="output_text", text="收工", annotations=[])],
            )
        return ModelResponse(output=[item], usage=Usage(), response_id=None)

    def stream_response(self, *args, **kwargs):
        raise NotImplementedError("本脚本只用同步入口")


def run(script, max_turns):
    model = ScriptedModel(script)
    agent = Agent(name="probe", model=model, tools=[ping])
    try:
        result = Runner.run_sync(
            agent, "开始", max_turns=max_turns, run_config=RunConfig(tracing_disabled=True)
        )
        return model.calls, result.final_output
    except Exception as exc:  # noqa: BLE001 - 这里就是要看它抛什么
        return model.calls, type(exc).__name__ + ": " + str(exc)


print("工具调用 + 纯文本, max_turns=10 ->", run(["tool", "message"], 10))
print("每轮都给工具调用, max_turns=3   ->", run(["tool"], 3))
```

真实输出：

```text
工具调用 + 纯文本, max_turns=10 -> (2, '收工')
每轮都给工具调用, max_turns=3   -> (3, 'MaxTurnsExceeded: Max turns (3) exceeded')
```

第一行印证了第一个出口：模型第 1 轮给工具调用、第 2 轮给纯文本，**循环在第 2 轮结束**——不是因为轮数用完（上限是 10），而是因为第 2 轮没有待办的活了。

第二行印证了第二个出口：模型被调用了 3 次（第 1、2、3 轮），第 4 轮开始前撞上 `current_turn > max_turns`，抛错。

### 为什么代码量最小

因为它**把状态管理和调度都省了**：

| 它省掉的 | 代价 |
|---|---|
| 状态容器（不像 LangGraph 要你先声明一份 State） | 中间状态得自己从 `result.new_items` 或 `RunState` 里捞 |
| 调度器（不像 CrewAI 要你声明角色和任务） | 分支只能写在工具里，或者用 handoff 换一个 agent |
| 内置的向量记忆 / 知识库（CrewAI 默认带 lancedb + chromadb） | 要做语义记忆得自己接一个 |

（它自己的钩子体系并不缺——`agents/lifecycle.py:46` 就有 `on_agent_end`；缺的是调度和状态容器这两层。）

**它省掉的正好是「你要为自己的业务想清楚」的部分**——不替你决定，也就不替你兜底。

### 适合与不适合

- **适合**：就是「模型 + 工具 + 循环」、要贴近原生 API、要最少的概念、想自己控制循环的每一步。
- **不适合**：流程有复杂分支/并行/人工审批节点、需要精细的状态持久化、需要框架帮你管多 Agent 的角色分工。

## 六、选型结论怎么下

### 依赖与体积：先上数字

数字是实测的。**三个框架各装进一个全新的空环境**（这样量到的才是它自己拉进来的东西，不会被别的包污染）：

```bash
uv venv --python 3.12 /tmp/fwmeas-langgraph
uv pip install --python /tmp/fwmeas-langgraph/bin/python langgraph==1.2.18
du -sh /tmp/fwmeas-langgraph/lib/python3.12/site-packages
uv pip list --python /tmp/fwmeas-langgraph/bin/python | tail -n +3 | wc -l
```

三个各跑一遍，读数：

| 框架 | 拉进来的包数 | 装完的体积 |
|---|---|---|
| LangGraph `1.2.18` | 38 | 30 MB |
| OpenAI Agents SDK `0.20.0` | 42 | 49 MB |
| CrewAI `1.15.32` | **137** | **691 MB** |

**差距是数量级的，值得看清楚为什么。** CrewAI 那 691 MB 里，体积大头是这些：

```text
162M  lancedb/        126M  pyarrow/      80M  onnxruntime/
 50M  chromadb_rust_bindings/   41M  kubernetes/   40M  grpc/
```

**这不是「CrewAI 写得臃肿」，是它把一整套东西做成了默认依赖**：向量库（lancedb / chromadb）负责记忆，pyarrow 和 onnxruntime 是它们的底层，kubernetes 来自它带的部署工具链。

**这对选型是硬约束**，至少在三件事上：

- **容器镜像**。691 MB 的依赖，镜像会明显变胖，冷启动和分发都变慢。
- **依赖审计**。137 个包里任何一个出 CVE，你都得跟着升——这是维护成本，不是一次性成本。
- **能不能读源码**。38 个包的环境，你翻源码时心里有数；137 个包，你会经常在某个陌生包里打转。

**一个容易搞错的对比**：三个装进**同一个**环境是 153 个包 / 743 MB，比 38+137+42=217 少。原因是有重叠（比如 `pydantic`、`httpx`、`openai` 三家都用）。**所以「合着装」的体积数字不能用来回答「谁的依赖重」**——必须分开装。

### 可观测性：三家各给了什么

问卷里没问这一条，但它决定「出事时你怎么查」。三家的做法完全不同，也都写在源码里。

**LangGraph：流（stream）。** 它的可观测性是把执行过程按几种模式吐出来，模式是一张写死的清单：

```text
langgraph/types.py:131
StreamMode = Literal[
langgraph/types.py:132
    "values", "updates", "checkpoints", "tasks", "debug", "messages", "custom"
```

七种模式，从「每个超步之后的完整状态」（`values`）到「每个任务的细节」（`tasks`）都有。**这是最细的一档**，代价是输出量也最大。

**OpenAI Agents SDK：span。** 它走的是 trace 那条路，而且**每个层级都有自己的 span 类型**：

```text
agents/tracing/span_data.py:28
class AgentSpanData(SpanData):
agents/tracing/span_data.py:98
class TurnSpanData(SpanData):
agents/tracing/span_data.py:135
class FunctionSpanData(SpanData):
agents/tracing/span_data.py:292
class GuardrailSpanData(SpanData):
```

读法：**agent 一层、轮次一层、函数调用一层、护栏一层，各是一个 span 类型**。分布式追踪那套概念（span / trace / processor）直接搬了过来——要接进公司现有的 APM，这一家最省事。

**CrewAI：事件总线。** 它把运行中的每一步变成一个事件发出去：

```text
crewai/events/event_bus.py:572
    def emit(self, source: Any, event: BaseEvent) -> Future[None] | None:
```

事件驱动的好处是自由（你想观测什么，就订阅什么事件）；**代价是你得先搞清楚有哪些事件**——事件类型在 `crewai/events/event_types.py` 里有一大堆。**开箱即用的「一条完整链路」，它不如前两家。**

按你的用途选：

| 你要的 | 优先选 |
|---|---|
| 开发期盯着中间状态看 | LangGraph 的 `values` / `updates` |
| 接进现有 APM / 分布式追踪 | SDK 的 span |
| 按业务事件做订阅（例如「每完成一个任务发个通知」） | CrewAI 的事件总线 |

### 场景 → 优先选

| 你的场景 | 优先选 | 理由（来自源码） |
|---|---|---|
| 模型 + 几个工具 + 一个循环 | **别上框架** | 三个框架在这里都是净开销；手写循环更好调 |
| 流程有分支/回退/并行，要断点续跑 | **LangGraph** | 通道 + 版本号天然支持任意节点恢复 |
| 要人工审批节点 | **LangGraph** / SDK | 中断是这两家的一等公民；CrewAI 只有任务级的「人点评最终答案」 |
| 角色分工是核心，产出是自然语言 | **CrewAI** | 字符串 context 正合「人话对答」，上手最快 |
| 要最少的概念、贴近原生 | **官方 SDK** | 抽象最少，`max_turns` 默认 10 兜底 |
| 镜像体积/依赖审计敏感 | **SDK** 或自己写 | 137 个包 vs 42 个包 |

### 什么时候该自己写

**一句判据：如果这个框架你只用得到它 20% 的功能，剩下 80% 全在跟你较劲，就自己写。**

具体一点，出现下面任意两条，就值得自己写：

- 你为了绕开框架的某个默认行为，写了比业务代码还长的适配层；
- 你要的中间状态，框架不让你拿到；
- 你在反复读它的源码，只为了搞清「它到底把参数传哪去了」——**这说明你的需求和它的模型不匹配**。

**手写循环的基线并不高**（进阶篇那一套就是几百行），而且**你手写的那部分，恰好是你最懂的那部分**。

### 什么时候该换框架

**出现这四个信号里的任意两个，就该认真评估迁移了：**

1. **你在给框架打补丁，而不是用框架**——补丁数超过你写的业务逻辑。
2. **升级一次小版本要改业务代码**，且改动原因你解释不清。
3. **依赖里出现你已经不想维护的东西**（比如某个已经被上游弃用的库，只是你还被链在上面）。
4. **你要做的事，框架的模型里没有对应位置**——比如你想让「一个角色改另一个角色的中间产物」，而 CrewAI 的角色间只有字符串。

**换的代价有多大，第一节第 ⑤ 题（锁定风险）已经量过了。** 这也是为什么「先自己写一遍」是有价值的：**你手写过的东西，才判定得了框架替你省了什么、又替你把什么锁死了。**

## 七、常见坑

**① 按热度选**

star 多不等于适合你。热度反映的是「上手的人多」，不是「生产里活得久」。**真正该看的是它的依赖清单和版本迭代频率**——第六节那张表，比 star 数有用得多。

**② 只看 demo**

demo 都很优雅，生产都很脏。前面那个 SDK 的实测就是例子：`max_turns` 默认 10，demo 里永远够用，因为 demo 只有两轮。**换个需要 30 步的任务，它中途抛 `MaxTurnsExceeded`。**

**判断方法**：读源码里那些**带默认值的上限**。`DEFAULT_MAX_TURNS = 10` 这种常量，就是作者替你做的决定。

**③ 忽略维护状态**

选了一个已进维护模式的框架，等于把未来的问题也一起选了。**查法**：看最近半年有没有实质提交（新增能力，不只是改文档），以及依赖里的库还在不在维护。

**④ 低估迁移成本**

框架深度耦合之后，换框架等于重写。**耦合点通常不在你写的代码上，而在状态里**：状态用的是框架自己的类型，序列化格式也是它的，迁移时这部分最疼。

**一个具体的建议**：把「状态」定义成自己的类型，框架类型只在边界上出现。

**⑤ 用框架做框架擅长之外的事**

硬掰会很痛苦。三个具体例子，每个都能在源码里看到原因：

- **用 CrewAI 传结构化数据**：它的角色间只有字符串拼接（`crewai/utilities/formatter.py:26`），你要 schema 就得自己全包。
- **用 SDK 搭复杂分支流程**：它的循环只有两个出口（无待办 / 超轮数），分支得塞进工具里。
- **用 LangGraph 写简单循环**：你得建节点、连边、写条件函数，才能表达一个 for 循环。

**共同的判断信号**：**当你在为框架写适配层，而不是在写业务，就是掰的方向错了。**

## 下一步

到这一篇，高级篇的结构性内容就走完了：可靠性、安全、成本、评测、集成，加今天的框架选型。

**接下来可以做什么**，三个方向，按投入从小到大：

**① 把你现在手上的项目过一遍这张问卷。** 五道题，十分钟。重点是第 ② 和第 ③ 题——断点续跑和人工审批，这两条是最常被 demo 阶段漏掉、上线前才补的。

**② 挑一个真实的小需求，用「不用框架」和「用一个框架」各写一遍。** 进阶篇那句话在这里落地：**框架不是魔法，它就是把你在前几篇里手写过的东西换了个更通用的写法。** 只有自己写过一遍，才判定得了它替你省的是哪部分。

**③ 如果你已经在用一个框架，去读三个地方**：主循环的退出条件、状态容器的写入点、依赖清单。这三处读完，你对它的判断就从「用得顺手」变成「知道它的边界在哪」——**这篇全部的力气，就是想说清这三处为什么值得读**。

:::info 与资料篇、进阶篇的关系
- 资料篇《开源 Agent 框架清单》→ 有哪些、一句话选它；
- 进阶篇《框架深挖·动手篇》→ 各搭一遍比手感；
- 本篇 → 读源码比机制，定选型。
:::

:::note 关于文中的运行结果
这篇里的内容分成三类，**请按类别对待**：

**实测**（真的跑出了数字/输出）：
- 第六节那张依赖表与体积表，命令写在正文里（`uv venv` + `uv pip install` 到三个空环境，再 `du -sh` 和 `pip list | wc -l`）；CrewAI 的体积大头也是 `du -sh` 的真实读数；
- 第三节的 LangGraph 状态实验：三行输出（`{'a': 2}` / `{'a': 3}` / `InvalidUpdateError`）都是真实跑出来的，用的是 `langgraph 1.2.18`；
- 第四节 CrewAI 的 `DIVIDERS` 与拼出来的 context 字符串，是真实调用该函数的输出；
- 第五节 SDK 的两行输出（`(2, '收工')` / `(3, 'MaxTurnsExceeded: Max turns (3) exceeded')`），是真实跑出来的，用的是一个不联网的假模型，跑的是 `openai-agents 0.20.0`。

**源码阅读**（读出来的机制，不是跑出来的）：本文所有形如 `路径:行号` 的断言，都是读源码得到的，引用是原文。行号对应的是写作时的这三个版本：`langgraph 1.2.18` / `crewai 1.15.32` / `openai-agents 0.20.0`。**版本一升，行号就可能变**，请以当时的源码为准。

**设计判断**（我的建议，不是实测也不是源码断言）：第一节的五问、第二维的拆解方式、第六节的「场景→优先选」与「什么时候自己写/换框架」、第七节的五条坑，以及各节的「适合与不适合」。

**这一篇没有模型实跑的输出**：本文验证的都是框架自身的机制（状态怎么合并、结果怎么传递、循环怎么退出），这些不依赖模型，用假模型或直接调函数就能验证；也正因如此，文中没有任何一个数字来自模型调用。

代码只用三个框架本身 + Python 标准库。
:::
