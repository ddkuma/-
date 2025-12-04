CREATE DATABASE judge_scoring_system;
USE judge_scoring_system;

-- 然后执行以下SQL创建表和数据
CREATE TABLE competitors (
    id INT AUTO_INCREMENT PRIMARY KEY,
    competitor_number VARCHAR(50) NOT NULL,
    status ENUM('waiting', 'scoring', 'completed') DEFAULT 'waiting',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

CREATE TABLE judges (
    id INT AUTO_INCREMENT PRIMARY KEY,
    judge_name VARCHAR(100) NOT NULL UNIQUE,
    status ENUM('online', 'offline') DEFAULT 'offline',
    last_active TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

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

INSERT INTO judges (judge_name) VALUES 
('评委1'),
('评委2'),
('评委3'),
('评委4'),
('评委5');

-- 就业赛道选手数据（3位数字格式：001-003）
INSERT INTO competitors (competitor_number) VALUES 
('001'),('002'),('003');

-- 成长赛道选手数据（2位数字格式：01-27）
INSERT INTO competitors (competitor_number) VALUES 
('01'),('02'),('03'),('04'),('05'),('06'),('07'),('08'),('09'),('10'),
('11'),('12'),('13'),('14'),('15'),('16'),('17'),('18'),('19'),('20'),
('21'),('22'),('23'),('24'),('25'),('26'),('27');