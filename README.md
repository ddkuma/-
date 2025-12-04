# 评委在线打分系统

## 🗄️ 数据库配置

**当前配置**：
- 数据库名：`cs`
- 用户名：`cs`
- 密码：`123456`
- 主机：`localhost`

**数据库表结构**：
- `competitors` - 选手信息表
- `judges` - 评委信息表  
- `scores` - 评分记录表

**初始数据**：
- 5位评委：评委1、评委2、评委3、评委4、评委5
- 5位示例选手：001、002、003、004、005

## 🎯 虚拟键盘评分功能

### 评分范围
- **最高分**：100分
- **最低分**：0分
- **精度**：支持小数点后两位

### 使用方法
1. **虚拟键盘**：点击数字按钮输入分数
   - 数字按钮：0-9
   - 小数点：输入小数部分
   - 清除按钮：清空当前输入

2. **输入规则**：
   - 只能输入一个小数点
   - 小数点后最多显示两位
   - 自动验证分数范围（0-100）
   - 超出范围的输入会被拒绝

3. **提交规则**：
   - 只有在输入有效分数后才能提交
   - 系统自动格式化分数（保留两位小数）
   - 提交成功后自动清除输入

### 方案三：重新初始化数据库

在MySQL中执行以下命令：

```sql
DROP DATABASE IF EXISTS judge_scoring_system;
CREATE DATABASE judge_scoring_system;
USE judge_scoring_system;

-- 创建选手表
CREATE TABLE competitors (
    id INT AUTO_INCREMENT PRIMARY KEY,
    competitor_number VARCHAR(50) NOT NULL,
    status ENUM('waiting', 'scoring', 'completed') DEFAULT 'waiting',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- 创建评委表
CREATE TABLE judges (
    id INT AUTO_INCREMENT PRIMARY KEY,
    judge_name VARCHAR(100) NOT NULL UNIQUE,
    status ENUM('online', 'offline') DEFAULT 'offline',
    last_active TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 创建评分表
CREATE TABLE scores (
    id INT AUTO_INCREMENT PRIMARY KEY,
    competitor_id INT NOT NULL,
    judge_id INT NOT NULL,
    score DECIMAL(4,2) NOT NULL,
    submitted_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (competitor_id) REFERENCES competitors(id) ON DELETE CASCADE,
    FOREIGN KEY (judge_id) REFERENCES judges(id) ON DELETE CASCADE,
    UNIQUE KEY unique_competitor_judge (competitor_id, judge_id)
);

-- 插入初始数据
INSERT INTO judges (judge_name) VALUES 
('评委1'),
('评委2'),
('评委3'),
('评委4'),
('评委5');

-- 添加成长赛道选手数据（2位数字格式：01-27）
INSERT INTO competitors (competitor_number) VALUES 
('01'),('02'),('03'),('04'),('05'),('06'),('07'),('08'),('09'),('10'),
('11'),('12'),('13'),('14'),('15'),('16'),('17'),('18'),('19'),('20'),
('21'),('22'),('23'),('24'),('25'),('26'),('27');

-- 添加就业赛道选手数据（3位数字格式：001-003）
INSERT INTO competitors (competitor_number) VALUES 
('001'),('002'),('003');
```

## 🚀 系统功能

一个功能完整的评委在线打分系统，支持管理端推送选手，评委端实时接收并打分，自动计算最终成绩。

## 系统架构

- **前端**: HTML + CSS + JavaScript
- **后端**: PHP + MySQL
- **数据库**: MySQL

## 功能特性

### 管理端功能
- ✅ 推送选手编号到前端
- ✅ 实时查看评委在线状态
- ✅ 接收所有评委打分数据
- ✅ 自动去除最高分和最低分
- ✅ 计算并展示剩余评委的平均分
- ✅ 选手状态管理

### 评委端功能
- ✅ 5位评委身份选择登录
- ✅ 实时接收管理端推送的选手信息
- ✅ 直观的点击式分数输入界面（0-100分）
- ✅ 分数确认和提交功能
- ✅ 实时连接状态显示

## 部署说明

### 1. 数据库配置
1. 安装MySQL数据库
2. 执行 `database/init.sql` 文件创建数据库和表结构
3. 修改 `config/database.php` 中的数据库连接信息

### 2. Web服务器配置
1. 确保PHP版本 >= 7.0
2. 安装PHP MySQL扩展
3. 将项目文件放置到Web服务器根目录
4. 确保Web服务器有读写权限

### 3. 目录结构